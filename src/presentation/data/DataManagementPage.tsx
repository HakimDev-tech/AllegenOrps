import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { addOperator, listOperators, setOperatorDisabled, type OperatorRole } from "../../infrastructure/persistence/operators";
import { getOperatorSession } from "../../infrastructure/persistence/operator-session";
import {
  decryptWorkspaceBackup,
  downloadEncryptedWorkspaceBackup,
  encryptWorkspaceBackup,
  isEncryptedWorkspaceBackup
} from "../../infrastructure/persistence/backup-encryption";
import {
  createWorkspaceBackup,
  restoreWorkspaceBackup,
  type BackupSummary
} from "../../infrastructure/persistence/backup";
import {
  readBrowserStorageStatus,
  requestPersistentBrowserStorage,
  type BrowserStorageStatus
} from "../../infrastructure/persistence/storage-capabilities";

interface DataManagementPageProps {
  database: IDBDatabase;
  securityDatabase: IDBDatabase;
  onRestored: () => void;
}

const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export function DataManagementPage({ database, securityDatabase, onRestored }: DataManagementPageProps) {
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [operators, setOperators] = useState<Awaited<ReturnType<typeof listOperators>>>([]);
  const [operatorError, setOperatorError] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<BrowserStorageStatus | null>(null);
  const [storageBusy, setStorageBusy] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<OperatorRole>("OPERATOR");
  const currentOperator = getOperatorSession();

  useEffect(() => {
    let active = true;
    void readBrowserStorageStatus().then(status => {
      if (active) setStorageStatus(status);
    }).catch(() => {
      if (active) setStorageStatus({ persistent: null, usageBytes: null, quotaBytes: null });
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    void listOperators(securityDatabase).then(setOperators).catch(cause => setOperatorError(cause instanceof Error ? cause.message : "Could not load operator accounts."));
  }, [securityDatabase]);

  async function handleAddOperator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentOperator || currentOperator.role !== "ADMIN") return;
    setOperatorError(null);
    try {
      const created = await addOperator(securityDatabase, currentOperator, { username: newUsername, displayName: newDisplayName, password: newPassword, role: newRole });
      setNewUsername(""); setNewDisplayName(""); setNewPassword(""); setNewRole("OPERATOR");
      setOperators(current => [...current, created].sort((left, right) => left.username.localeCompare(right.username)));
    } catch (cause) {
      setOperatorError(cause instanceof Error ? cause.message : "Could not create operator account.");
    }
  }

  async function handleDisableOperator(id: string, disabled: boolean) {
    if (!currentOperator) return;
    setOperatorError(null);
    try {
      await setOperatorDisabled(securityDatabase, currentOperator, id, disabled);
      setOperators(current => current.map(operator => operator.id === id ? { ...operator, disabled } : operator));
    } catch (cause) {
      setOperatorError(cause instanceof Error ? cause.message : "Could not update operator access.");
    }
  }

  async function handleExport() {
    if (busy) return;
    setBusy("export");
    setError(null);
    setMessage(null);
    try {
      const passphrase = window.prompt("Set a backup passphrase (minimum 12 characters). It is not stored by AllergenOps. If lost, this backup cannot be recovered.");
      if (passphrase === null) return;
      if (passphrase.length < 12) throw new Error("Use a backup passphrase of at least 12 characters.");
      const confirmation = window.prompt("Re-enter the backup passphrase to confirm it.");
      if (confirmation === null) return;
      if (confirmation !== passphrase) throw new Error("The backup passphrase confirmation does not match. No backup was exported.");
      const backup = await createWorkspaceBackup(database);
      const encrypted = await encryptWorkspaceBackup(backup, passphrase);
      downloadEncryptedWorkspaceBackup(encrypted, backup.exportedAt);
      setMessage(
        `Backup generated: ${backup.data.ingredientRevisions.length} ingredient revisions, ${backup.data.recipeRevisions.length} recipe revisions, ${backup.data.crossContactRevisions.length} cross-contact revisions and ${backup.data.auditEvents.length} audit events.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The workspace backup could not be generated.");
    } finally {
      setBusy(null);
    }
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    if (busy) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setError("Backup files must be 25 MB or smaller.");
      setMessage(null);
      return;
    }
    if (
      !window.confirm(
        "Restore this backup? This permanently replaces all current ingredient revisions, recipe revisions, cross-contact revisions, audit events and metadata in this browser workspace. Export a backup of the current workspace first if you may need it."
      )
    ) {
      return;
    }

    setBusy("import");
    setError(null);
    setMessage(null);
    try {
      const raw = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error("The selected file is not valid JSON.");
      }
      if (isEncryptedWorkspaceBackup(parsed)) {
        const passphrase = window.prompt("Enter the passphrase used to encrypt this backup.");
        if (passphrase === null) return;
        parsed = await decryptWorkspaceBackup(parsed, passphrase);
      }
      const summary: BackupSummary = await restoreWorkspaceBackup(database, parsed);
      onRestored();
      setMessage(
        `Restore complete: ${summary.ingredientRevisions} ingredient revisions, ${summary.recipeRevisions} recipe revisions, ${summary.crossContactRevisions} cross-contact revisions and ${summary.auditEvents} audit events restored.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The backup could not be restored.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <header className="dossier-header">
        <div>
          <div className="dossier-header__eyebrow">LOCAL STORAGE & PORTABLE BACKUP VAULT</div>
          <h1 className="dossier-header__title">Backup & restore</h1>
          <p className="dossier-header__desc">
            Export an encrypted, portable copy of this local IndexedDB workspace or restore a previously validated backup file.
          </p>
        </div>
      </header>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {message && <div className="notice notice--success" role="status">{message}</div>}

      <section className="vault-grid" aria-label="Backup operations">
        <article className="vault-card">
          <div>
            <div className="dossier-header__eyebrow">01 / EXPORT SNAPSHOT</div>
            <h2>Create workspace backup</h2>
            <p style={{ marginTop: "6px", fontSize: "14px", color: "var(--ink-secondary)" }}>
              Download an AES-256-GCM encrypted snapshot of every ingredient, recipe, and cross-contact revision, audit event, and metadata record. Validated before encryption.
            </p>
          </div>
          <div className="vault-stats">
            Format: Encrypted JSON · Local IndexedDB ({database.name} v{database.version})
          </div>
          <div>
            <button type="button" className="btn btn--primary" onClick={handleExport} disabled={busy !== null}>
              {busy === "export" ? "Preparing backup…" : "Download backup"}
            </button>
          </div>
        </article>

        <article className="vault-card vault-card--danger">
          <div>
            <div className="dossier-header__eyebrow">02 / REPLACE WORKSPACE</div>
            <h2>Restore workspace backup</h2>
            <p style={{ marginTop: "6px", fontSize: "14px", color: "var(--ink-secondary)" }}>
              Restore a compatible AllergenOps JSON backup. The complete file is validated before any current local data is replaced.
            </p>
          </div>
          <div className="vault-stats">
            Max file size: 25 MB · Replaces all local records
          </div>
          <div>
            <label className="btn btn--danger" style={{ cursor: busy !== null ? "not-allowed" : "pointer" }}>
              {busy === "import" ? "Validating and restoring…" : "Choose backup file"}
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImport}
                disabled={busy !== null}
                style={{ position: "absolute", width: "1px", height: "1px", opacity: 0, overflow: "hidden" }}
              />
            </label>
          </div>
        </article>
      </section>

      <section className="dossier-panel" aria-labelledby="browser-storage-health-heading">
        <div className="dossier-panel__head">
          <div>
            <div className="dossier-header__eyebrow">BROWSER STORAGE TELEMETRY</div>
            <h2 id="browser-storage-health-heading">Storage health</h2>
          </div>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            disabled={storageBusy}
            onClick={async () => {
              setStorageBusy(true);
              try {
                const granted = await requestPersistentBrowserStorage();
                const status = await readBrowserStorageStatus();
                setStorageStatus(status);
                if (granted === false) setError("The browser did not grant persistent storage. Export encrypted backups regularly; eviction risk remains.");
                else if (granted === true) setMessage("The browser granted persistent storage for this origin. This does not prevent manual deletion or device failure.");
                else setMessage("Persistent storage requests are not supported by this browser.");
              } catch (cause) {
                setError(cause instanceof Error ? cause.message : "Could not request persistent browser storage.");
              } finally {
                setStorageBusy(false);
              }
            }}
          >
            {storageBusy ? "Checking…" : "Request persistent storage"}
          </button>
        </div>
        {storageStatus === null ? (
          <p className="form-hint">Reading browser storage estimate…</p>
        ) : (
          <div className="vault-stats" aria-live="polite">
            <p>Persistent storage: <strong>{storageStatus.persistent === null ? "Not reported" : storageStatus.persistent ? "Granted" : "Not granted"}</strong></p>
            <p>Estimated origin usage: <strong>{storageStatus.usageBytes === null ? "Unavailable" : `${(storageStatus.usageBytes / 1024 / 1024).toFixed(1)} MB`}</strong></p>
            <p>Estimated quota: <strong>{storageStatus.quotaBytes === null ? "Unavailable" : `${(storageStatus.quotaBytes / 1024 / 1024).toFixed(1)} MB`}</strong></p>
            {storageStatus.usageBytes !== null && storageStatus.quotaBytes !== null && storageStatus.quotaBytes > 0 && (
              <p>Estimated quota usage: <strong>{Math.min(100, storageStatus.usageBytes / storageStatus.quotaBytes * 100).toFixed(1)}%</strong></p>
            )}
          </div>
        )}
        <p className="form-hint">
          Browser estimates are advisory, can change, and are not a guarantee that the next transaction will fit. Persistent storage reduces automatic eviction risk but cannot prevent quota exhaustion, user deletion, profile loss or device failure. A successful business write is acknowledged only after its encrypted snapshot commit completes.
        </p>
      </section>

      <section className="dossier-panel" aria-labelledby="storage-limitations-heading">
        <div className="dossier-panel__head">
          <div>
            <div className="dossier-header__eyebrow">LOCAL-FIRST ARCHITECTURE NOTES</div>
            <h2 id="storage-limitations-heading">Important storage limitations</h2>
          </div>
        </div>
        <ul style={{ paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px", color: "var(--ink-secondary)" }}>
          <li>Workspace records are stored as an encrypted snapshot in this browser profile. Export and store backups separately from this device.</li>
          <li>Restore replaces the current local records; it does not merge or synchronize workspaces.</li>
          <li>Only validated AllergenOps backups for the England profile and supported schema are accepted.</li>
          <li>New exports are encrypted with a passphrase you choose. Compatible historical plaintext backups remain importable; protect them as sensitive files.</li>
          <li>The HMAC audit chain detects changes made without the vault key, but it is not external timestamping or legal non-repudiation. Local operator accounts do not prove legal identity.</li>
        </ul>
      </section>

      <section className="dossier-panel" aria-labelledby="operator-management-heading" style={{ marginTop: "24px" }}>
        <div className="dossier-panel__head">
          <div>
            <div className="dossier-header__eyebrow">LOCAL ACCESS CONTROL</div>
            <h2 id="operator-management-heading">Operator accounts</h2>
            <p className="dossier-header__desc">Signed in as {currentOperator?.displayName ?? "Unknown"} · {currentOperator?.role ?? "No role"}</p>
          </div>
        </div>
        {operatorError && <div className="notice notice--error" role="alert">{operatorError}</div>}
        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <thead><tr><th>Operator</th><th>Username</th><th>Role</th><th>Access</th>{currentOperator?.role === "ADMIN" && <th>Action</th>}</tr></thead>
            <tbody>
              {operators.map(item => (
                <tr key={item.id}>
                  <td><span className="ledger-table__primary">{item.displayName}</span></td>
                  <td className="ledger-table__mono">{item.username}</td>
                  <td>{item.role}</td>
                  <td>{item.id === currentOperator?.id ? "Current session" : item.disabled ? "Disabled" : "Enabled"}</td>
                  {currentOperator?.role === "ADMIN" && <td><button type="button" className="btn btn--quiet btn--sm" disabled={item.id === currentOperator.id || (item.role === "ADMIN" && !item.disabled && operators.filter(value => value.role === "ADMIN" && !value.disabled).length <= 1)} onClick={() => void handleDisableOperator(item.id, !item.disabled)}>{item.id === currentOperator.id ? "Current" : item.disabled ? "Enable" : "Disable"}</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {currentOperator?.role === "ADMIN" && (
          <form onSubmit={handleAddOperator} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: "12px", marginTop: "20px" }}>
            <label className="field"><span>Username</span><input required minLength={3} maxLength={64} value={newUsername} onChange={event => setNewUsername(event.target.value)} /></label>
            <label className="field"><span>Display name</span><input required maxLength={120} value={newDisplayName} onChange={event => setNewDisplayName(event.target.value)} /></label>
            <label className="field"><span>Initial password (14+ chars)</span><input required type="password" minLength={14} maxLength={256} value={newPassword} onChange={event => setNewPassword(event.target.value)} /></label>
            <label className="field"><span>Role</span><select value={newRole} onChange={event => setNewRole(event.target.value as OperatorRole)}><option value="OPERATOR">Operator</option><option value="REVIEWER">Reviewer</option><option value="ADMIN">Administrator</option></select></label>
            <div style={{ display: "flex", alignItems: "end" }}><button type="submit" className="btn btn--primary">Create operator</button></div>
          </form>
        )}
        <p className="ledger-table__sub" style={{ marginTop: "12px" }}>Accounts authenticate locally in this browser profile. They are not centrally managed identities and cannot prove a person's legal identity. Account credentials are not included in workspace backups.</p>
      </section>
    </>
  );
}
