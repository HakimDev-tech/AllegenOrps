import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openAllergenOpsDatabase } from "../../src/infrastructure/persistence/database";
import {
  createWorkspaceBackup,
  restoreWorkspaceBackup
} from "../../src/infrastructure/persistence/backup";
import {
  decryptWorkspaceBackup,
  encryptWorkspaceBackup
} from "../../src/infrastructure/persistence/backup-encryption";

describe("encrypted backup restore integration", () => {
  const opened: IDBDatabase[] = [];
  const names: string[] = [];

  async function database(): Promise<IDBDatabase> {
    const name = `allergenops-encrypted-${crypto.randomUUID()}`;
    names.push(name);
    const db = await openAllergenOpsDatabase(name);
    opened.push(db);
    return db;
  }

  afterEach(async () => {
    for (const db of opened.splice(0)) closeDatabase(db);
    for (const name of names.splice(0)) {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("Database deletion blocked."));
      });
    }
  });

  it("restores an encrypted workspace snapshot through the production restore validator", async () => {
    const source = await database();
    const target = await database();
    const snapshot = await createWorkspaceBackup(source);
    const encrypted = await encryptWorkspaceBackup(snapshot, "correct horse battery");
    const decrypted = await decryptWorkspaceBackup(encrypted, "correct horse battery");

    const result = await restoreWorkspaceBackup(target, decrypted);
    expect(result.metadataRecords).toBeGreaterThan(0);
    await expect(createWorkspaceBackup(target)).resolves.toMatchObject({
      format: "allergenops-backup",
      formatVersion: 2,
      data: { metadata: expect.arrayContaining([{ key: "schemaVersion", value: 3 }]) }
    });
  });

  it("does not touch the target database when decryption fails", async () => {
    const source = await database();
    const target = await database();
    const snapshot = await createWorkspaceBackup(source);
    const encrypted = await encryptWorkspaceBackup(snapshot, "correct horse battery");

    await expect(decryptWorkspaceBackup(encrypted, "wrong passphrase"))
      .rejects.toThrow("Unable to decrypt this backup. Check the passphrase or file integrity.");
    await expect(createWorkspaceBackup(target)).resolves.toMatchObject({
      data: { metadata: expect.arrayContaining([{ key: "schemaVersion", value: 3 }]) }
    });
  });
});
