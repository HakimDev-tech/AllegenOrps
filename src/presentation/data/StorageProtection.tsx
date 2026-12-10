import { useEffect, useState } from "react";
import {
  readBrowserStorageStatus,
  requestPersistentBrowserStorage,
  type BrowserStorageStatus
} from "../../infrastructure/persistence/storage-capabilities";

function formatBytes(value: number | null): string {
  if (value === null) return "Unavailable";
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function StorageProtection() {
  const [status, setStatus] = useState<BrowserStorageStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    try {
      setStatus(await readBrowserStorageStatus());
    } catch {
      setStatus({ persistent: null, usageBytes: null, quotaBytes: null });
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function protectStorage() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await requestPersistentBrowserStorage();
      setMessage(result === true
        ? "The browser granted persistent storage. Continue making independent backups."
        : result === false
          ? "The browser did not grant persistent storage. Keep frequent independent backups."
          : "This browser does not expose persistent-storage controls.");
      await refresh();
    } catch {
      setMessage("The browser could not change the storage-persistence setting.");
    } finally {
      setBusy(false);
    }
  }

  const persistenceLabel = status?.persistent === true
    ? "PERSISTENT STORAGE GRANTED"
    : status?.persistent === false
      ? "STORAGE EVICTION MAY OCCUR"
      : "PERSISTENCE STATUS UNKNOWN";

  return (
    <section className="storage-protection" aria-labelledby="storage-protection-title">
      <div>
        <div className="eyebrow">BROWSER STORAGE / CAPACITY</div>
        <h2 id="storage-protection-title">Local data retention</h2>
        <p>{persistenceLabel}. Browser persistence reduces automatic eviction risk; it does not protect against user deletion, device loss, corruption or profile damage.</p>
        <dl>
          <div><dt>Estimated workspace origin usage</dt><dd>{formatBytes(status?.usageBytes ?? null)}</dd></div>
          <div><dt>Estimated origin quota</dt><dd>{formatBytes(status?.quotaBytes ?? null)}</dd></div>
        </dl>
        {message && <p role="status">{message}</p>}
      </div>
      <button type="button" className="button button--quiet" onClick={protectStorage} disabled={busy || status?.persistent === true}>
        {busy ? "Requesting…" : status?.persistent === true ? "Storage protected" : "Request persistent storage"}
      </button>
    </section>
  );
}
