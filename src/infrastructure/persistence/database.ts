const DATABASE_NAME = "allergenops";
const DATABASE_VERSION = 5;

export const STORE_NAMES = {
  ingredients: "ingredientRevisions",
  recipes: "recipeRevisions",
  audit: "auditEvents",
  crossContacts: "crossContactRevisions",
  metadata: "metadata",
  operators: "operators",
  auditChain: "auditChain",
  workspaceVault: "workspaceVault"
} as const;

export type StoreName = typeof STORE_NAMES[keyof typeof STORE_NAMES];

function createIngredientStore(db: IDBDatabase): void {
  const store = db.createObjectStore(STORE_NAMES.ingredients, { keyPath: "id" });
  store.createIndex("by-ingredient", "ingredientId", { unique: false });
  store.createIndex("by-status", "status", { unique: false });
  store.createIndex("by-version", ["ingredientId", "version"], { unique: true });
}

function createRecipeStore(db: IDBDatabase): void {
  const store = db.createObjectStore(STORE_NAMES.recipes, { keyPath: "id" });
  store.createIndex("by-recipe", "recipeId", { unique: false });
  store.createIndex("by-status", "status", { unique: false });
  store.createIndex("by-version", ["recipeId", "version"], { unique: true });
}

function createAuditStore(db: IDBDatabase): void {
  const store = db.createObjectStore(STORE_NAMES.audit, { keyPath: "id" });
  store.createIndex("by-revision", "revisionId", { unique: false });
  store.createIndex("by-type", "type", { unique: false });
  store.createIndex("by-time", "occurredAt", { unique: false });
}

function createCrossContactStore(db: IDBDatabase): void {
  const store = db.createObjectStore(STORE_NAMES.crossContacts, { keyPath: "id" });
  store.createIndex("by-record", "recordId", { unique: false });
  store.createIndex("by-status", "status", { unique: false });
  store.createIndex("by-recipe", "recipeId", { unique: false });
  store.createIndex("by-version", ["recordId", "version"], { unique: true });
}

function createMetadataStore(db: IDBDatabase): void {
  db.createObjectStore(STORE_NAMES.metadata, { keyPath: "key" });
}

/**
 * Schema migrations are additive. Existing user records are never deleted or
 * rewritten as an implicit side effect of opening the database.
 */
function migrateDatabase(
  db: IDBDatabase,
  transaction: IDBTransaction,
  oldVersion: number
): void {
  if (oldVersion < 1) {
    createIngredientStore(db);
    createRecipeStore(db);
    createAuditStore(db);
    createMetadataStore(db);
  }

  if (oldVersion < 2) {
    const audit = transaction.objectStore(STORE_NAMES.audit);
    if (!audit.indexNames.contains("by-reviewer")) {
      audit.createIndex("by-reviewer", "reviewerId", { unique: false });
    }
    transaction.objectStore(STORE_NAMES.metadata).put({
      key: "schemaVersion",
      value: 2
    });
  }

  if (oldVersion < 3) {
    if (!db.objectStoreNames.contains(STORE_NAMES.crossContacts)) {
      createCrossContactStore(db);
    }
    transaction.objectStore(STORE_NAMES.metadata).put({ key: "schemaVersion", value: 3 });
  }

  if (oldVersion < 4) {
    if (!db.objectStoreNames.contains(STORE_NAMES.operators)) {
      const operators = db.createObjectStore(STORE_NAMES.operators, { keyPath: "id" });
      operators.createIndex("by-username", "usernameNormalized", { unique: true });
    }
    if (!db.objectStoreNames.contains(STORE_NAMES.auditChain)) {
      db.createObjectStore(STORE_NAMES.auditChain, { keyPath: "sequence", autoIncrement: true });
    }
    transaction.objectStore(STORE_NAMES.metadata).put({ key: "schemaVersion", value: 4 });
  }

  if (oldVersion < 5) {
    if (!db.objectStoreNames.contains(STORE_NAMES.workspaceVault)) {
      db.createObjectStore(STORE_NAMES.workspaceVault, { keyPath: "id" });
    }
    transaction.objectStore(STORE_NAMES.metadata).put({ key: "schemaVersion", value: 5 });
  }
}

export function openAllergenOpsDatabase(name = DATABASE_NAME, factory?: IDBFactory): Promise<IDBDatabase> {
  const databaseFactory = factory ?? globalThis.indexedDB;
  if (!databaseFactory) {
    return Promise.reject(new Error("IndexedDB is not available in this environment."));
  }

  return new Promise((resolve, reject) => {
    const request = databaseFactory.open(name, DATABASE_VERSION);
    let settled = false;

    const fail = (error: Error): void => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    request.onupgradeneeded = event => {
      const transaction = request.transaction;
      if (!transaction) {
        fail(new Error("IndexedDB upgrade transaction is unavailable."));
        return;
      }
      try {
        migrateDatabase(request.result, transaction, event.oldVersion);
      } catch (error) {
        transaction.abort();
        fail(error instanceof Error ? error : new Error("IndexedDB migration failed."));
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      if (settled) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
      settled = true;
    };

    request.onerror = () => fail(request.error ?? new Error("Unable to open IndexedDB."));
    request.onblocked = () => {
      fail(new Error("Database upgrade is blocked by another open connection. Close other application tabs and retry."));
    };
  });
}

/**
 * Requests strict transaction durability for business-record writes. Browsers
 * that do not implement the durability option fall back to the standard
 * IndexedDB read-write transaction; callers still rely on transaction completion
 * and must maintain independent backups.
 */
export function createDurableWriteTransaction(
  db: IDBDatabase,
  storeNames: string | string[]
): IDBTransaction {
  try {
    return db.transaction(storeNames, "readwrite", { durability: "strict" });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return db.transaction(storeNames, "readwrite");
  }
}

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

export function normalizePersistenceError(error: unknown, fallback: string): Error {
  const name = typeof error === "object" && error !== null && "name" in error
    ? String((error as { name?: unknown }).name)
    : "";
  if (name === "QuotaExceededError") {
    return new Error(
      "Browser storage is full. The workspace could not be saved. Keep this session open, export an encrypted backup if possible, then free browser storage before retrying."
    );
  }
  if (name === "SecurityError" || name === "NotAllowedError") {
    return new Error("Browser storage access is blocked. Check this site's storage permissions and reopen AllergenOps.");
  }
  return error instanceof Error ? error : new Error(fallback);
}

export type WriteCommitHook = (database: IDBDatabase) => Promise<void>;
let writeCommitHook: WriteCommitHook | null = null;
let writeAdmissionClosed = false;
let activeWriteTransactions = 0;
let writeIdleResolvers: (() => void)[] = [];

export function closeWriteAdmission(): void {
  writeAdmissionClosed = true;
}

export function openWriteAdmission(): void {
  writeAdmissionClosed = false;
}

export async function waitForPendingWriteTransactions(): Promise<void> {
  if (activeWriteTransactions === 0) return;
  await new Promise<void>(resolve => writeIdleResolvers.push(resolve));
}

function finishWriteTransaction(): void {
  activeWriteTransactions = Math.max(0, activeWriteTransactions - 1);
  if (activeWriteTransactions === 0) {
    const resolvers = writeIdleResolvers;
    writeIdleResolvers = [];
    for (const resolve of resolvers) resolve();
  }
}

export function configureWriteCommitHook(hook: WriteCommitHook | null): void {
  writeCommitHook = hook;
}

export function transactionResult(
  transaction: IDBTransaction,
  options: { allowDuringLock?: boolean } = {}
): Promise<void> {
  const isWrite = transaction.mode === "readwrite";
  if (isWrite && writeAdmissionClosed && !options.allowDuringLock) {
    try { transaction.abort(); } catch { /* The transaction may already be inactive. */ }
    return Promise.reject(new Error("The workspace is locking. New write transactions are temporarily blocked."));
  }
  if (isWrite) activeWriteTransactions += 1;

  return new Promise((resolve, reject) => {
    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      if (isWrite) finishWriteTransaction();
    };

    transaction.oncomplete = () => {
      const hook = isWrite ? writeCommitHook : null;
      if (hook) {
        void hook(transaction.db).then(() => {
          finish();
          resolve();
        }, error => {
          finish();
          reject(error);
        });
      } else {
        finish();
        resolve();
      }
    };
    transaction.onabort = () => {
      finish();
      reject(normalizePersistenceError(transaction.error, "IndexedDB transaction aborted."));
    };
    transaction.onerror = () => reject(normalizePersistenceError(transaction.error, "IndexedDB transaction failed."));
  });
}

export function closeDatabase(db: IDBDatabase): void {
  db.close();
}
