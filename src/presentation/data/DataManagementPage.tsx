import { useState, type ChangeEvent } from "react";
import {
  createWorkspaceBackup,
  downloadWorkspaceBackup,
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
      const backup = await createWorkspaceBackup(database);
      downloadWorkspaceBackup(backup);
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
    if (!window.confirm(
      "Restore this backup? This permanently replaces all current ingredient, recipe and cross-contact revisions, audit events and metadata in this browser workspace. Export a backup of the current workspace first if you may need it."
    )) return;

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
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / DATA MANAGEMENT</div>
          <h1>Data &amp; backup</h1>
          <p>Export a portable copy of this local workspace or restore a previously exported backup.</p>
        </div>
      </div>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {message && <div className="notice notice--success" role="status">{message}</div>}

      <section className="data-management-grid" aria-label="Backup operations">
        <article className="data-management-card">
          <div className="eyebrow">01 / EXPORT</div>
          <h2>Create workspace backup</h2>
          <p>Download a JSON snapshot containing every ingredient, recipe and cross-contact revision, audit event and metadata record. The file is validated before it is offered for download.</p>
          <button type="button" className="button button--primary" onClick={handleExport} disabled={busy !== null}>
            {busy === "export" ? "Preparing backup…" : "Download backup"}
          </button>
        </article>

        <article className="data-management-card">
          <div className="eyebrow">02 / RESTORE</div>
          <h2>Restore workspace backup</h2>
          <p>Restore a compatible AllergenOps JSON backup. The complete file is validated before any current data is replaced.</p>
          <label className="button button--quiet data-management-file">
            {busy === "import" ? "Validating and restoring…" : "Choose backup file"}
            <input type="file" accept=".json,application/json" onChange={handleImport} disabled={busy !== null} />
          </label>
        </article>
      </section>

      <section className="data-management-notes">
        <h2>Important storage limitations</h2>
        <ul>
          <li>Workspace records remain in this browser profile. A backup should be stored separately from this device.</li>
          <li>Restore replaces the current local records; it does not merge or synchronize workspaces.</li>
          <li>Only validated AllergenOps backups for the England profile and supported schema are accepted.</li>
          <li>Backup files are not encrypted. Store them securely and do not include customer medical or personal data.</li>
          <li>The local audit trail is not tamper-proof. A backup preserves recorded events, not proof that they were never modified.</li>
        </ul>
      </section>
    </>
  );
}
