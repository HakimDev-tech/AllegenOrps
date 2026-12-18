export interface BrowserStorageStatus {
  persistent: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
}

/**
 * Reports browser storage capabilities without treating an estimate as a
 * guarantee. IndexedDB remains user-clearable and is never a backup service.
 */
export async function readBrowserStorageStatus(): Promise<BrowserStorageStatus> {
  if (typeof navigator === "undefined" || !("storage" in navigator)) {
    return { persistent: null, usageBytes: null, quotaBytes: null };
  }

  const storage = navigator.storage;
  const [persistent, estimate] = await Promise.all([
    typeof storage.persisted === "function"
      ? storage.persisted().catch(() => null)
      : Promise.resolve(null),
    typeof storage.estimate === "function"
      ? storage.estimate().catch(() => null)
      : Promise.resolve(null)
  ]);

  return {
    persistent,
    usageBytes: typeof estimate?.usage === "number" ? estimate.usage : null,
    quotaBytes: typeof estimate?.quota === "number" ? estimate.quota : null
  };
}

/**
 * Must be called from an explicit user action. A grant reduces automatic
 * eviction risk but does not prevent users or browser tools from deleting data.
 */
export async function requestPersistentBrowserStorage(): Promise<boolean | null> {
  if (typeof navigator === "undefined" || typeof navigator.storage?.persist !== "function") {
    return null;
  }
  return navigator.storage.persist();
}
