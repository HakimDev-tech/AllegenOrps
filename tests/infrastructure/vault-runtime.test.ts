import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import { closeDatabase, configureWriteCommitHook, openAllergenOpsDatabase, openWriteAdmission, requestResult, STORE_NAMES, transactionResult } from "../../src/infrastructure/persistence/database";
import { IngredientRepository } from "../../src/infrastructure/persistence/repositories";
import { clearUnlockedVaultKey, setUnlockedVaultKey } from "../../src/infrastructure/persistence/vault-keyring";
import { closeUnlockedWorkspaceDatabase, lockUnlockedWorkspaceDatabase, openUnlockedWorkspaceDatabase, persistEncryptedWorkspaceSnapshot } from "../../src/infrastructure/persistence/vault-runtime";
import { decryptVaultRecord, type VaultEnvelope } from "../../src/infrastructure/persistence/vault-crypto";

describe("encrypted workspace vault runtime", () => {
  let physical: IDBDatabase | undefined;
  const name = `allergenops-vault-test-${crypto.randomUUID()}`;
  const keyBytes = new Uint8Array(32).fill(37);
  let key: CryptoKey;

  async function readPhysical<T>(store: string, id: IDBValidKey): Promise<T | undefined> {
    const tx = physical!.transaction(store, "readonly");
    const completed = transactionResult(tx);
    const value = await requestResult(tx.objectStore(store).get(id)) as T | undefined;
    await completed;
    return value;
  }

  afterEach(async () => {
    closeUnlockedWorkspaceDatabase();
    openWriteAdmission();
    clearUnlockedVaultKey();
    if (physical) closeDatabase(physical);
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Vault test database deletion was blocked."));
    });
  });

  it("stores only authenticated ciphertext in persistent IndexedDB and restores it after relock", async () => {
    key = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
    setUnlockedVaultKey(key);
    physical = await openAllergenOpsDatabase(name);
    const workspace = await openUnlockedWorkspaceDatabase(physical, key);
    const revision: IngredientRevision = {
      id: crypto.randomUUID(), ingredientId: crypto.randomUUID(), version: 1,
      name: "Confidential flour", composition: "Wheat flour", status: "UNVERIFIED",
      evidenceIds: [], createdAt: new Date().toISOString(),
      assertions: ALLERGEN_IDS.map(allergenId => ({ allergenId, state: "UNKNOWN" }))
    };
    await new IngredientRepository(workspace).save(revision);

    const plaintextCountTx = physical.transaction(STORE_NAMES.ingredients, "readonly");
    const plaintextCountDone = transactionResult(plaintextCountTx);
    const plaintextCount = await requestResult(plaintextCountTx.objectStore(STORE_NAMES.ingredients).count());
    await plaintextCountDone;
    expect(plaintextCount).toBe(0);

    const envelope = await readPhysical<VaultEnvelope>(STORE_NAMES.workspaceVault, "workspace");
    expect(envelope?.format).toBe("allergenops-vault-record");
    const snapshot = await decryptVaultRecord<{ stores: { ingredients: IngredientRevision[] } }>(envelope!, key);
    expect(snapshot.stores.ingredients).toHaveLength(1);
    expect(snapshot.stores.ingredients[0].name).toBe("Confidential flour");

    closeUnlockedWorkspaceDatabase();
    setUnlockedVaultKey(key);
    const reopened = await openUnlockedWorkspaceDatabase(physical, key);
    expect(await new IngredientRepository(reopened).getByRevisionId(revision.id)).toEqual(revision);
  });
  it("drains committed writes before locking and rejects writes admitted after lock begins", async () => {
    key = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
    setUnlockedVaultKey(key);
    physical = await openAllergenOpsDatabase(name);
    const workspace = await openUnlockedWorkspaceDatabase(physical, key);

    const write = workspace.transaction(STORE_NAMES.ingredients, "readwrite");
    const writeDone = transactionResult(write);
    write.objectStore(STORE_NAMES.ingredients).put({
      id: "persist-before-lock",
      name: "Committed before lock"
    });

    const locking = lockUnlockedWorkspaceDatabase();
    const lateWrite = workspace.transaction(STORE_NAMES.ingredients, "readwrite");
    const lateWriteDone = transactionResult(lateWrite);
    await expect(lateWriteDone).rejects.toThrow("workspace is locking");

    await writeDone;
    await locking;

    const envelope = await readPhysical<VaultEnvelope>(STORE_NAMES.workspaceVault, "workspace");
    const snapshot = await decryptVaultRecord<{ stores: { ingredients: { id: string; name: string }[] } }>(envelope!, key);
    expect(snapshot.stores.ingredients).toEqual([
      { id: "persist-before-lock", name: "Committed before lock" }
    ]);
  });

  it("keeps the workspace open when an encrypted flush fails during locking", async () => {
    key = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
    setUnlockedVaultKey(key);
    physical = await openAllergenOpsDatabase(name);
    const workspace = await openUnlockedWorkspaceDatabase(physical, key);

    const write = workspace.transaction(STORE_NAMES.ingredients, "readwrite");
    const writeDone = transactionResult(write);
    write.objectStore(STORE_NAMES.ingredients).put({
      id: "pending-flush-failure",
      name: "Must remain recoverable in memory"
    });
    closeDatabase(physical);

    const locking = lockUnlockedWorkspaceDatabase();
    const writeFailure = expect(writeDone).rejects.toBeInstanceOf(Error);
    const lockFailure = expect(locking).rejects.toBeInstanceOf(Error);
    await Promise.all([writeFailure, lockFailure]);

    const read = workspace.transaction(STORE_NAMES.ingredients, "readonly");
    const readDone = transactionResult(read);
    const retained = await requestResult(read.objectStore(STORE_NAMES.ingredients).get("pending-flush-failure"));
    await readDone;
    expect(retained).toEqual({
      id: "pending-flush-failure",
      name: "Must remain recoverable in memory"
    });
  });

  it("performs a fresh final snapshot after an earlier commit hook failure", async () => {
    key = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
    setUnlockedVaultKey(key);
    physical = await openAllergenOpsDatabase(name);
    const workspace = await openUnlockedWorkspaceDatabase(physical, key);

    let failFirstCommit = true;
    configureWriteCommitHook(async database => {
      if (failFirstCommit) {
        failFirstCommit = false;
        throw new Error("simulated transient snapshot hook failure");
      }
      await persistEncryptedWorkspaceSnapshot(database);
    });
    const write = workspace.transaction(STORE_NAMES.ingredients, "readwrite");
    const writeDone = transactionResult(write);
    write.objectStore(STORE_NAMES.ingredients).put({
      id: "final-lock-retry",
      name: "Persisted by final lock flush"
    });
    await expect(writeDone).rejects.toThrow("simulated transient snapshot hook failure");

    await lockUnlockedWorkspaceDatabase();

    const envelope = await readPhysical<VaultEnvelope>(STORE_NAMES.workspaceVault, "workspace");
    const snapshot = await decryptVaultRecord<{ stores: { ingredients: { id: string; name: string }[] } }>(envelope!, key);
    expect(snapshot.stores.ingredients).toEqual([
      { id: "final-lock-retry", name: "Persisted by final lock flush" }
    ]);
  });

});
