import { useState, type ChangeEvent } from "react";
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

interface DataManagementPageProps {
  database: IDBDatabase;
  onRestored: () => void;
}

const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export function DataManagementPage({ database, onRestored }: DataManagementPageProps) {
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
            Format: Unencrypted JSON · Local IndexedDB ({database.name} v{database.version})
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

      <section className="dossier-panel" aria-labelledby="storage-limitations-heading">
        <div className="dossier-panel__head">
          <div>
            <div className="dossier-header__eyebrow">LOCAL-FIRST ARCHITECTURE NOTES</div>
            <h2 id="storage-limitations-heading">Important storage limitations</h2>
          </div>
        </div>
        <ul style={{ paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px", color: "var(--ink-secondary)" }}>
          <li>Workspace records remain in this browser profile. Export and store backups separately from this device.</li>
          <li>Restore replaces the current local records; it does not merge or synchronize workspaces.</li>
          <li>Only validated AllergenOps backups for the England profile and supported schema are accepted.</li>
          <li>New exports are encrypted with a passphrase you choose. Older unencrypted backups remain importable; protect them as sensitive files.</li>
          <li>The local audit trail is not tamper-proof. A backup preserves recorded events, not proof that they were never modified.</li>
        </ul>
      </section>
    </>
  );
}
