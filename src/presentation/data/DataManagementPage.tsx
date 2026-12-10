import { useState, type ChangeEvent } from "react";
import { StorageProtection } from "./StorageProtection";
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DataManagementPage({ database, onRestored }: DataManagementPageProps) {
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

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

  function handleFileSelection(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = "";
    setError(null);
    setMessage(null);
    if (!file) return;
    if (busy) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setSelectedFile(null);
      setError("Backup files must be 25 MB or smaller.");
      return;
    }
    setSelectedFile(file);
  }

  async function handleRestore() {
    if (busy || !selectedFile) return;
    const file = selectedFile;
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
      setSelectedFile(null);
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

  function cancelRestore() {
    if (busy) return;
    setSelectedFile(null);
    setError(null);
  }

  return (
    <div className="data-control">
      <header className="data-control__heading">
        <div>
          <div className="eyebrow">WORKSPACE / DATA CONTROL</div>
          <h1>Data &amp; backup</h1>
          <p>Move a complete, validated copy of this local workspace between browser profiles or devices.</p>
        </div>
        <div className="data-control__scope"><span className="data-control__scope-mark" aria-hidden="true">LOCAL</span><span>IndexedDB · this browser profile</span></div>
      </header>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {message && <div className="notice notice--success" role="status">{message}</div>}

      <StorageProtection />

      <section className="data-control__operations" aria-label="Workspace backup operations">
        <article className="data-control__operation data-control__operation--export">
          <div className="data-control__operation-top"><span>01 / OUTBOUND</span><span className="data-control__operation-code">JSON · V2</span></div>
          <div className="data-control__operation-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M16 4v17m-6-6 6 6 6-6M6 24v4h20v-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter"/></svg></div>
          <h2>Create a workspace backup</h2>
          <p>Package every ingredient, recipe and cross-contact revision, audit event and metadata record into one portable JSON file. The snapshot is validated before download.</p>
          <div className="data-control__operation-foot"><span>MAX RESTORE SIZE <strong>25 MB</strong></span><button type="button" className="button button--primary" onClick={handleExport} disabled={busy !== null}>{busy === "export" ? "Preparing snapshot…" : "Download JSON backup"} <span aria-hidden="true">↓</span></button></div>
        </article>

        <article className="data-control__operation data-control__operation--restore">
          <div className="data-control__operation-top"><span>02 / INBOUND</span><span className="data-control__operation-code">VALIDATE → REPLACE</span></div>
          <div className="data-control__operation-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M16 28V11m-6 6 6-6 6 6M6 8V4h20v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter"/></svg></div>
          <h2>Restore a workspace backup</h2>
          <p>Select a compatible AllergenOps backup. Its complete structure, records, references and schema marker are validated before the current workspace is changed.</p>
          <label className="button button--quiet data-control__file-button">
            {busy === "import" ? "Restoring…" : "Choose a JSON backup"}
            <input type="file" accept=".json,application/json" onChange={handleFileSelection} disabled={busy !== null} />
          </label>
          <div className="data-control__file-hint">Accepted format: AllergenOps JSON · England profile · up to 25 MB</div>
        </article>
      </section>

      {selectedFile && <section className="data-control__restore-review" aria-labelledby="restore-review-title">
        <div className="data-control__restore-review-copy">
          <div className="eyebrow">RESTORE REVIEW / CONFIRMATION REQUIRED</div>
          <h2 id="restore-review-title">Replace the current workspace?</h2>
          <p>The selected file has not been restored. Confirm only if this is the intended backup.</p>
          <div className="data-control__selected-file"><span className="data-control__file-icon" aria-hidden="true">JSON</span><span><strong>{selectedFile.name}</strong><small>{formatBytes(selectedFile.size)} · selected file</small></span></div>
        </div>
        <div className="data-control__restore-warning" role="alert">
          <strong>This operation replaces local data.</strong>
          <p>All current ingredient, recipe and cross-contact revisions, audit events and metadata in this browser workspace will be permanently replaced. This is not a merge and cannot be undone from inside AllergenOps.</p>
          <div className="data-control__restore-actions">
            <button type="button" className="button button--quiet" onClick={cancelRestore} disabled={busy !== null}>Cancel</button>
            <button type="button" className="button button--danger" onClick={handleRestore} disabled={busy !== null}>{busy === "import" ? "Validating and restoring…" : "Confirm replacement"}</button>
          </div>
        </div>
      </section>}

      <section className="data-control__principles" aria-label="Storage and backup limitations">
        <div className="data-control__principles-heading"><div className="eyebrow">OPERATING CONDITIONS</div><h2>Know what the backup does — and does not do.</h2></div>
        <div className="data-control__principles-grid">
          <article><span>01</span><div><strong>Local by default</strong><p>Workspace records remain in this browser profile. A downloaded backup must be stored separately from this device.</p></div></article>
          <article><span>02</span><div><strong>Replace, never merge</strong><p>Restore replaces the local records. It does not synchronize, reconcile or combine two workspaces.</p></div></article>
          <article><span>03</span><div><strong>Validated format</strong><p>Only supported AllergenOps backups for the England profile and compatible schema are accepted.</p></div></article>
          <article><span>04</span><div><strong>Plaintext file</strong><p>Backup files are not encrypted. Store them securely and do not include customer medical or personal data.</p></div></article>
          <article><span>05</span><div><strong>Audit limitations</strong><p>The local audit trail is not tamper-proof. A backup preserves recorded events, not proof that they were never modified.</p></div></article>
        </div>
      </section>
    </div>
  );
}
