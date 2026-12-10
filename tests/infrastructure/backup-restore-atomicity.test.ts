import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openAllergenOpsDatabase, STORE_NAMES, transactionResult } from "../../src/infrastructure/persistence/database";
import { createWorkspaceBackup, restoreWorkspaceBackup } from "../../src/infrastructure/persistence/backup";
import { clearUnlockedVaultKey, setUnlockedVaultKey } from "../../src/infrastructure/persistence/vault-keyring";
import { appendPreparedAuditEntry, prepareAuditEntry } from "../../src/infrastructure/persistence/audit-integrity";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import { IngredientRepository } from "../../src/infrastructure/persistence/repositories";

describe("workspace restore atomicity", () => {
  const names: string[] = [];
  const opened: IDBDatabase[] = [];

  async function database(): Promise<IDBDatabase> {
    const name = `allergenops-restore-atomicity-${crypto.randomUUID()}`;
    names.push(name);
    const db = await openAllergenOpsDatabase(name);
    opened.push(db);
    return db;
  }

  afterEach(async () => {
    clearUnlockedVaultKey();
    for (const db of opened.splice(0)) closeDatabase(db);
    for (const name of names.splice(0)) {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("Restore test database deletion was blocked."));
      });
    }
  });

  it("fails before replacing data when the audit signing key is unavailable", async () => {
    const source = await database();
    const target = await database();
    const seedKey = await crypto.subtle.importKey(
      "raw", new Uint8Array(32).fill(31), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]
    );
    setUnlockedVaultKey(seedKey);
    const ingredient = {
      id: crypto.randomUUID(),
      ingredientId: crypto.randomUUID(),
      version: 1,
      name: "Restore fixture",
      composition: "Test ingredient",
      status: "UNVERIFIED" as const,
      evidenceIds: [],
      createdAt: "2026-12-10T10:00:00.000Z",
      assertions: ALLERGEN_IDS.map(allergenId => ({ allergenId, state: "UNKNOWN" as const }))
    };
    await new IngredientRepository(source).save(ingredient);
    const event = {
      id: crypto.randomUUID(),
      type: "INGREDIENT_CREATED" as const,
      revisionId: ingredient.id,
      reviewerId: "operator-test",
      occurredAt: "2026-12-10T10:00:00.000Z"
    };
    const prepared = await prepareAuditEntry(source, event);
    const eventWrite = source.transaction(
      [STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata],
      "readwrite"
    );
    const eventWriteDone = transactionResult(eventWrite);
    eventWrite.objectStore(STORE_NAMES.audit).add(event);
    appendPreparedAuditEntry(eventWrite, prepared);
    await eventWriteDone;

    const metadataWrite = target.transaction(STORE_NAMES.metadata, "readwrite");
    metadataWrite.objectStore(STORE_NAMES.metadata).put({ key: "restoreSentinel", value: "preserve-me" });
    await transactionResult(metadataWrite);

    const backup = await createWorkspaceBackup(source);
    clearUnlockedVaultKey();

    await expect(restoreWorkspaceBackup(target, backup))
      .rejects.toThrow("The local workspace vault is locked.");

    const read = target.transaction(STORE_NAMES.metadata, "readonly");
    const completed = transactionResult(read);
    const sentinel = await new Promise<{ key: string; value: string } | undefined>((resolve, reject) => {
      const request = read.objectStore(STORE_NAMES.metadata).get("restoreSentinel");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await completed;
    expect(sentinel).toEqual({ key: "restoreSentinel", value: "preserve-me" });
    const chainRead = target.transaction(STORE_NAMES.auditChain, "readonly");
    const chainDone = transactionResult(chainRead);
    expect(await new Promise<number>((resolve, reject) => {
      const request = chainRead.objectStore(STORE_NAMES.auditChain).count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    })).toBe(0);
    await chainDone;
  });
  it("refuses to export audit history after an event has been modified", async () => {
    const db = await database();
    const key = await crypto.subtle.importKey(
      "raw", new Uint8Array(32).fill(47), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]
    );
    setUnlockedVaultKey(key);
    const ingredient = {
      id: crypto.randomUUID(),
      ingredientId: crypto.randomUUID(),
      version: 1,
      name: "Integrity fixture",
      composition: "Test ingredient",
      status: "UNVERIFIED" as const,
      evidenceIds: [],
      createdAt: "2026-12-10T10:00:00.000Z",
      assertions: ALLERGEN_IDS.map(allergenId => ({ allergenId, state: "UNKNOWN" as const }))
    };
    await new IngredientRepository(db).save(ingredient);
    const event = {
      id: crypto.randomUUID(),
      type: "INGREDIENT_CREATED" as const,
      revisionId: ingredient.id,
      reviewerId: "operator-test",
      occurredAt: "2026-12-10T10:00:00.000Z"
    };
    const prepared = await prepareAuditEntry(db, event);
    const write = db.transaction([STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata], "readwrite");
    const completed = transactionResult(write);
    write.objectStore(STORE_NAMES.audit).add(event);
    appendPreparedAuditEntry(write, prepared);
    await completed;

    const tamper = db.transaction(STORE_NAMES.audit, "readwrite");
    const tamperDone = transactionResult(tamper);
    const request = tamper.objectStore(STORE_NAMES.audit).get(event.id);
    request.onsuccess = () => tamper.objectStore(STORE_NAMES.audit).put({
      ...request.result,
      reviewerId: "tampered-operator"
    });
    await tamperDone;

    await expect(createWorkspaceBackup(db)).rejects.toThrow("invalid audit chain");
  });

});
