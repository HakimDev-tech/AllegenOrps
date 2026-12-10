import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  authenticateOperator,
  createFirstAdministrator,
  hasOperators
} from "../../infrastructure/persistence/operators";
import { establishOperatorSession, getOperatorSession } from "../../infrastructure/persistence/operator-session";

export function OperatorAccess({ database, children }: { database: IDBDatabase; children: ReactNode }) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [operator, setOperator] = useState(getOperatorSession());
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
      const identity = configured
        ? await authenticateOperator(database, username, password)
        : await createFirstAdministrator(database, { username, displayName, password });
      establishOperatorSession(identity);
      setOperator(identity);
      setPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Operator authentication failed.");
      if (!configured) {
        void hasOperators(database).then(setConfigured).catch(() => undefined);
      }
    } finally {
      setBusy(false);
    }
  }

  if (operator) return <>{children}</>;
  if (configured === null && !error) {
    return <main className="main-stage"><div className="loading-dossier" role="status"><div className="empty-dossier__title">Checking local access…</div></div></main>;
  }

  return (
    <main className="main-stage" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "32px 20px" }}>
      <section className="dossier-panel" style={{ width: "min(100%, 480px)" }} aria-labelledby="operator-access-title">
        <div className="dossier-header__eyebrow">ALLERGENOPS · LOCAL WORKSPACE ACCESS</div>
        <h1 id="operator-access-title" className="dossier-header__title" style={{ fontSize: "28px", marginTop: "10px" }}>
          {configured ? "Operator sign-in" : "Create workspace administrator"}
        </h1>
        <p className="dossier-header__desc">
          {configured
            ? "Sign in with an individual local operator account. Your session remains in memory and ends when this application context is closed."
            : "This workspace has no operator accounts. Create its first administrator before accessing operational records."}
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
            {!configured && <span className="ledger-table__sub">Minimum 14 characters. The password is never stored in plaintext.</span>}
          </label>
          {error && <div className="notice notice--error" role="alert">{error}</div>}
          <button className="btn btn--primary" type="submit" disabled={busy}>
            {busy ? "Verifying…" : configured ? "Sign in" : "Create administrator"}
          </button>
        </form>
        <p className="ledger-table__sub" style={{ marginTop: "18px" }}>
          Local account protection is not a remote identity provider. Anyone with direct access to browser storage and application code may bypass local controls.
        </p>
      </section>
    </main>
  );
}
