import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openAllergenOpsDatabase } from "../../src/infrastructure/persistence/database";
import { addOperator, authenticateOperator, createFirstAdministrator, setOperatorDisabled } from "../../src/infrastructure/persistence/operators";
import { clearUnlockedVaultKey, setUnlockedVaultKey } from "../../src/infrastructure/persistence/vault-keyring";

describe("local operator authentication", () => {
  const name = `allergenops-operators-${crypto.randomUUID()}`;
  let db: IDBDatabase | undefined;

  afterEach(async () => {
    clearUnlockedVaultKey();
    if (db) closeDatabase(db);
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Operator test database deletion was blocked."));
    });
  });

  it("creates individual credentials, wraps one vault key per operator and enforces disabled accounts", async () => {
    db = await openAllergenOpsDatabase(name);
    const admin = await createFirstAdministrator(db, {
      username: "owner",
      displayName: "Workspace Owner",
      password: "correct horse battery staple 2026"
    });
    setUnlockedVaultKey(admin.vaultKey);

    await expect(authenticateOperator(db, "owner", "wrong password")).rejects.toThrow("Invalid username or password.");
    const adminLogin = await authenticateOperator(db, "OWNER", "correct horse battery staple 2026");
    expect(adminLogin.operator.id).toBe(admin.operator.id);

    const reviewer = await addOperator(db, admin.operator, {
      username: "reviewer.one",
      displayName: "Reviewer One",
      password: "reviewer password phrase 2026",
      role: "REVIEWER"
    });
    const reviewerLogin = await authenticateOperator(db, "reviewer.one", "reviewer password phrase 2026");
    const adminRaw = new Uint8Array(await crypto.subtle.exportKey("raw", adminLogin.vaultKey));
    const reviewerRaw = new Uint8Array(await crypto.subtle.exportKey("raw", reviewerLogin.vaultKey));
    expect([...reviewerRaw]).toEqual([...adminRaw]);

    const authenticationInFlight = authenticateOperator(
      db, "reviewer.one", "reviewer password phrase 2026"
    );
    await setOperatorDisabled(db, admin.operator, reviewer.id, true);
    await expect(authenticationInFlight).rejects.toThrow("Invalid username or password.");
    await expect(authenticateOperator(db, "reviewer.one", "reviewer password phrase 2026"))
      .rejects.toThrow("Invalid username or password.");
    await expect(setOperatorDisabled(db, admin.operator, admin.operator.id, true))
      .rejects.toThrow("cannot disable their own active account");
    await expect(setOperatorDisabled(
      db,
      { ...admin.operator, id: "stale-admin-session" },
      admin.operator.id,
      true
    )).rejects.toThrow("last administrator account cannot be disabled");
  });
});
