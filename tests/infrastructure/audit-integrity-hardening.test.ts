import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openAllergenOpsDatabase, STORE_NAMES, transactionResult } from "../../src/infrastructure/persistence/database";
import { appendPreparedAuditEntry, prepareAuditEntry, verifyAuditChain } from "../../src/infrastructure/persistence/audit-integrity";
import { clearUnlockedVaultKey, setUnlockedVaultKey } from "../../src/infrastructure/persistence/vault-keyring";

describe("audit-chain cryptographic envelope", () => {
  const name = `allergenops-audit-hardening-${crypto.randomUUID()}`;
  let db: IDBDatabase | undefined;

  afterEach(async () => {
    clearUnlockedVaultKey();
    if (db) closeDatabase(db);
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Audit test database deletion was blocked."));
    });
  });

  it("authenticates sequence and timestamp metadata, not only the event body", async () => {
    const key = await crypto.subtle.importKey(
      "raw", new Uint8Array(32).fill(81), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]
    );
    setUnlockedVaultKey(key);
    db = await openAllergenOpsDatabase(name);
    const event = {
      id: crypto.randomUUID(),
      type: "INGREDIENT_CREATED",
      revisionId: crypto.randomUUID(),
      reviewerId: "operator-test",
      occurredAt: "2026-12-10T10:00:00.000Z"
    };
    const prepared = await prepareAuditEntry(db, event);
    expect(prepared.entry.keyVersion).toBe(2);
    expect(prepared.entry.sequence).toBe(1);

    const write = db.transaction([STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata], "readwrite");
    const completed = transactionResult(write);
    write.objectStore(STORE_NAMES.audit).add(event);
    appendPreparedAuditEntry(write, prepared);
    await completed;

    expect((await verifyAuditChain(db)).valid).toBe(true);

    const tamper = db.transaction(STORE_NAMES.auditChain, "readwrite");
    const tamperDone = transactionResult(tamper);
    const store = tamper.objectStore(STORE_NAMES.auditChain);
    const request = store.get(1);
    request.onsuccess = () => store.put({ ...request.result, recordedAt: "2099-01-01T00:00:00.000Z" });
    await tamperDone;

    const report = await verifyAuditChain(db);
    expect(report.valid).toBe(false);
    expect(report.errors.join(" ")).toContain("authentication");
  });

  it("rejects a prepared entry when another writer advanced the chain head", async () => {
    const key = await crypto.subtle.importKey(
      "raw", new Uint8Array(32).fill(82), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]
    );
    setUnlockedVaultKey(key);
    db = await openAllergenOpsDatabase(name);
    const first = { id: crypto.randomUUID(), type: "FIRST" };
    const stale = await prepareAuditEntry(db, { id: crypto.randomUUID() });
    const firstPrepared = await prepareAuditEntry(db, first);
    const firstWrite = db.transaction([STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata], "readwrite");
    const firstDone = transactionResult(firstWrite);
    firstWrite.objectStore(STORE_NAMES.audit).add(first);
    appendPreparedAuditEntry(firstWrite, firstPrepared);
    await firstDone;

    const staleWrite = db.transaction([STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata], "readwrite");
    const staleDone = transactionResult(staleWrite);
    staleWrite.objectStore(STORE_NAMES.audit).add({ id: stale.entry.eventId, type: "STALE" });
    appendPreparedAuditEntry(staleWrite, stale);
    await expect(staleDone).rejects.toBeTruthy();
    expect((await verifyAuditChain(db)).valid).toBe(true);
  });
});
