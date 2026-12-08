const DATABASE_NAME = "allergenops";
const DATABASE_VERSION = 1;

export const STORE_NAMES = {
  ingredients: "ingredientRevisions",
  recipes: "recipeRevisions",
  audit: "auditEvents",
  metadata: "metadata"
} as const;

export type StoreName = typeof STORE_NAMES[keyof typeof STORE_NAMES];

export function openAllergenOpsDatabase(name = DATABASE_NAME): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available in this environment."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      const transaction = request.transaction;
      if (!transaction) {
        request.transaction?.abort();
        return;
      }

      if (!db.objectStoreNames.contains(STORE_NAMES.ingredients)) {
        const store = db.createObjectStore(STORE_NAMES.ingredients, { keyPath: "id" });
        store.createIndex("by-ingredient", "ingredientId", { unique: false });
        store.createIndex("by-status", "status", { unique: false });
        store.createIndex("by-version", ["ingredientId", "version"], { unique: true });
      }

      if (!db.objectStoreNames.contains(STORE_NAMES.recipes)) {
        const store = db.createObjectStore(STORE_NAMES.recipes, { keyPath: "id" });
        store.createIndex("by-recipe", "recipeId", { unique: false });
        store.createIndex("by-status", "status", { unique: false });
        store.createIndex("by-version", ["recipeId", "version"], { unique: true });
      }

      if (!db.objectStoreNames.contains(STORE_NAMES.audit)) {
        const store = db.createObjectStore(STORE_NAMES.audit, { keyPath: "id" });
        store.createIndex("by-revision", "revisionId", { unique: false });
        store.createIndex("by-type", "type", { unique: false });
        store.createIndex("by-time", "occurredAt", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_NAMES.metadata)) {
        db.createObjectStore(STORE_NAMES.metadata, { keyPath: "key" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error("Unable to open IndexedDB."));
    request.onblocked = () => reject(new Error("Database upgrade is blocked by another open connection."));
  });
}

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

export function transactionResult(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
}

export function closeDatabase(db: IDBDatabase): void {
  db.close();
}
