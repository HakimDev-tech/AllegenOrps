import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  authenticateOperator,
  createFirstAdministrator,
  hasOperators,
  type OperatorIdentity
} from "../../infrastructure/persistence/operators";
import { establishOperatorSession, getOperatorSession } from "../../infrastructure/persistence/operator-session";
import { clearUnlockedVaultKey, setUnlockedVaultKey } from "../../infrastructure/persistence/vault-keyring";
import { closeUnlockedWorkspaceDatabase, openUnlockedWorkspaceDatabase } from "../../infrastructure/persistence/vault-runtime";
import { initializeLegacyAuditChain, verifyAuditChain } from "../../infrastructure/persistence/audit-integrity";

export function OperatorAccess({
  database,
  children
}: {
  database: IDBDatabase;
  children: (workspaceDatabase: IDBDatabase, operatorDatabase: IDBDatabase) => ReactNode;
}) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [operator, setOperator] = useState<OperatorIdentity | null>(getOperatorSession());
  const [workspaceDatabase, setWorkspaceDatabase] = useState<IDBDatabase | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void hasOperators(database).then(value => {
      if (active) setConfigured(value);
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not inspect local operator accounts.");
    });
    return () => { active = false; };
  }, [database]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = configured
        ? await authenticateOperator(database, username, password)
        : await createFirstAdministrator(database, { username, displayName, password });
      setUnlockedVaultKey(result.vaultKey);
      const unlocked = await openUnlockedWorkspaceDatabase(database, result.vaultKey);
      await initializeLegacyAuditChain(unlocked);
      const integrity = await verifyAuditChain(unlocked);
      if (!integrity.valid) {
        closeUnlockedWorkspaceDatabase();
        clearUnlockedVaultKey();
        throw new Error(`Audit integrity verification failed: ${integrity.errors.join(" ")}`);
      }
      establishOperatorSession(result.operator);
      setOperator(result.operator);
      setWorkspaceDatabase(unlocked);
      setPassword("");
    } catch (cause) {
      closeUnlockedWorkspaceDatabase();
      clearUnlockedVaultKey();
      setError(cause instanceof Error ? cause.message : "Operator authentication or workspace unlock failed.");
      if (!configured) void hasOperators(database).then(setConfigured).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  if (operator && workspaceDatabase) return <>{children(workspaceDatabase, database)}</>;
  if (configured === null && !error) {
    return <main className="main-stage"><div className="loading-dossier" role="status"><div className="empty-dossier__title">Checking local access…</div></div></main>;
  }

  return (
    <main className="main-stage" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "32px 20px" }}>
      <section className="dossier-panel" style={{ width: "min(100%, 480px)" }} aria-labelledby="operator-access-title">
        <div className="dossier-header__eyebrow">ALLERGENOPS · ENCRYPTED LOCAL WORKSPACE</div>
        <h1 id="operator-access-title" className="dossier-header__title" style={{ fontSize: "28px", marginTop: "10px" }}>
          {configured ? "Operator sign-in" : "Create workspace administrator"}
        </h1>
        <p className="dossier-header__desc">
          {configured
            ? "Sign in with your individual operator account. Your password unlocks the encrypted local workspace; the vault key remains in memory only."
            : "Create the first administrator. This password protects the workspace encryption key and cannot be recovered if lost."}
        </p>
        <form onSubmit={submit} style={{ display: "grid", gap: "14px", marginTop: "24px" }}>
          <label style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
            Username
            <input autoComplete="username" required minLength={3} maxLength={64} value={username} onChange={event => setUsername(event.target.value)} />
          </label>
          {!configured && (
            <label style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
              Display name
              <input autoComplete="name" required maxLength={120} value={displayName} onChange={event => setDisplayName(event.target.value)} />
            </label>
          )}
          <label style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
            Password
            <input type="password" autoComplete={configured ? "current-password" : "new-password"} required minLength={configured ? 1 : 14} maxLength={256} value={password} onChange={event => setPassword(event.target.value)} />
            {!configured && <span className="ledger-table__sub">Minimum 14 characters. Losing every operator password means losing access to the encrypted workspace.</span>}
          </label>
          {error && <div className="notice notice--error" role="alert">{error}</div>}
          <button className="btn btn--primary" type="submit" disabled={busy}>
            {busy ? "Authenticating and unlocking…" : configured ? "Sign in & unlock" : "Create administrator & encrypt workspace"}
          </button>
        </form>
        <p className="ledger-table__sub" style={{ marginTop: "18px" }}>
          Encryption protects stored workspace records at rest. It does not protect against malicious code executing in the unlocked application, compromised browser extensions, or an attacker controlling the operating system.
        </p>
      </section>
    </main>
  );
}
