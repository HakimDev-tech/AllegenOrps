import { describe, expect, it } from "vitest";
import {
  decryptWorkspaceBackup,
  encryptWorkspaceBackup,
  isEncryptedWorkspaceBackup
} from "../../src/infrastructure/persistence/backup-encryption";
import type { WorkspaceBackup } from "../../src/infrastructure/persistence/backup";

const fixture: WorkspaceBackup = {
  format: "allergenops-backup",
  formatVersion: 2,
  exportedAt: "2026-12-10T12:00:00.000Z",
  profile: { id: "GB-ENG-FSA-14", jurisdiction: "England", version: 1 } as WorkspaceBackup["profile"],
  data: {
    ingredientRevisions: [],
    recipeRevisions: [],
    crossContactRevisions: [],
    auditEvents: [],
    metadata: [{ key: "schemaVersion", value: 3 }]
  }
};

describe("encrypted workspace backups", () => {
  it("round-trips a backup through authenticated encryption", async () => {
    const encrypted = await encryptWorkspaceBackup(fixture, "correct horse battery");
    expect(isEncryptedWorkspaceBackup(encrypted)).toBe(true);
    expect(encrypted.ciphertext).not.toContain("allergenops-backup");
    await expect(decryptWorkspaceBackup(encrypted, "correct horse battery")).resolves.toEqual(fixture);
  });

  it("rejects a wrong passphrase without exposing cryptographic details", async () => {
    const encrypted = await encryptWorkspaceBackup(fixture, "correct horse battery");
    await expect(decryptWorkspaceBackup(encrypted, "incorrect passphrase"))
      .rejects.toThrow("Unable to decrypt this backup. Check the passphrase or file integrity.");
  });

  it("rejects malformed encrypted envelopes", async () => {
    await expect(decryptWorkspaceBackup({ format: "allergenops-encrypted-backup" }, "some passphrase"))
      .rejects.toThrow("Encrypted backup envelope is invalid or uses an unsupported format.");
  });

  it("uses a fresh salt and IV for each export", async () => {
    const first = await encryptWorkspaceBackup(fixture, "correct horse battery");
    const second = await encryptWorkspaceBackup(fixture, "correct horse battery");
    expect(first.salt).not.toBe(second.salt);
    expect(first.iv).not.toBe(second.iv);
  });

  it("rejects ciphertext tampering", async () => {
    const encrypted = await encryptWorkspaceBackup(fixture, "correct horse battery");
    const replacement = encrypted.ciphertext[0] === "A" ? "B" : "A";
    const tampered = { ...encrypted, ciphertext: replacement + encrypted.ciphertext.slice(1) };
    await expect(decryptWorkspaceBackup(tampered, "correct horse battery"))
      .rejects.toThrow("Unable to decrypt this backup. Check the passphrase or file integrity.");
  });

  it("requires a minimum passphrase length", async () => {
    await expect(encryptWorkspaceBackup(fixture, "short"))
      .rejects.toThrow("Use a backup passphrase of at least 12 characters.");
  });
});
