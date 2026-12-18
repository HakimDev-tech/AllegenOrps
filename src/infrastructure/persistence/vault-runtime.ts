import { IDBFactory } from "fake-indexeddb";
import {
  closeDatabase,
  closeWriteAdmission,
  configureWriteCommitHook,
  createDurableWriteTransaction,
  openAllergenOpsDatabase,
  openWriteAdmission,
  requestResult,
  STORE_NAMES,
  transactionResult,
  waitForPendingWriteTransactions
} from "./database";
import { encryptVaultRecord, decryptVaultRecord, type VaultEnvelope } from "./vault-crypto";
import { clearUnlockedVaultKey } from "./vault-keyring";

interface WorkspaceSnapshot {
  format: "allergenops-workspace-snapshot";
  version: 1;
  stores: {
    ingredients: unknown[];
    recipes: unknown[];
    audit: unknown[];
    crossContacts: unknown[];
    metadata: unknown[];
    auditChain: unknown[];
  };
}
const SNAPSHOT_STORES = [
  STORE_NAMES.ingredients,
  STORE_NAMES.recipes,
  STORE_NAMES.audit,
  STORE_NAMES.crossContacts,
  STORE_NAMES.metadata,
  STORE_NAMES.auditChain
] as const;

let physicalDatabase: IDBDatabase | null = null;
let unlockedDatabase: IDBDatabase | null = null;
let vaultKey: CryptoKey | null = null;
let flushQueue: Promise<void> = Promise.resolve();
let releaseWorkspaceLock: (() => void) | null = null;

function isSnapshot(value: unknown): value is WorkspaceSnapshot {
  if (!value || typeof value !== "object") return false;
  const snapshot = value as Partial<WorkspaceSnapshot>;
  return snapshot.format === "allergenops-workspace-snapshot" &&
    snapshot.version === 1 && !!snapshot.stores &&
    ["ingredients", "recipes", "audit", "crossContacts", "metadata", "auditChain"].every(name => Array.isArray((snapshot.stores as Record<string, unknown>)[name]));
}

async function readSnapshot(db: IDBDatabase): Promise<WorkspaceSnapshot> {
  const tx = db.transaction([...SNAPSHOT_STORES], "readonly");
  const completed = transactionResult(tx);
  const [ingredients, recipes, audit, crossContacts, metadata, auditChain] = await Promise.all([
    requestResult(tx.objectStore(STORE_NAMES.ingredients).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.recipes).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.audit).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.crossContacts).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.metadata).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.auditChain).getAll())
  ]);
  await completed;
  return {
    format: "allergenops-workspace-snapshot",
    version: 1,
    stores: { ingredients, recipes, audit, crossContacts, metadata, auditChain }
  };
}

async function writeSnapshot(db: IDBDatabase, snapshot: WorkspaceSnapshot): Promise<void> {
  const tx = db.transaction([...SNAPSHOT_STORES], "readwrite");
  const completed = transactionResult(tx);
  const values: [string, readonly unknown[]][] = [
    [STORE_NAMES.ingredients, snapshot.stores.ingredients],
    [STORE_NAMES.recipes, snapshot.stores.recipes],
    [STORE_NAMES.audit, snapshot.stores.audit],
    [STORE_NAMES.crossContacts, snapshot.stores.crossContacts],
    [STORE_NAMES.metadata, snapshot.stores.metadata],
    [STORE_NAMES.auditChain, snapshot.stores.auditChain]
  ];
  for (const [name, records] of values) {
    const store = tx.objectStore(name);
    store.clear();
    for (const record of records) store.put(record);
  }
  await completed;
}

async function readVaultEnvelope(db: IDBDatabase): Promise<VaultEnvelope | undefined> {
  const tx = db.transaction(STORE_NAMES.workspaceVault, "readonly");
  const completed = transactionResult(tx);
  const value = await requestResult(tx.objectStore(STORE_NAMES.workspaceVault).get("workspace"));
  await completed;
  return value as VaultEnvelope | undefined;
}

async function writeEncryptedSnapshot(snapshot: WorkspaceSnapshot): Promise<void> {
  if (!physicalDatabase || !vaultKey) throw new Error("Workspace vault is not initialized.");
  const encrypted = await encryptVaultRecord("workspace", snapshot, vaultKey);
  const tx = createDurableWriteTransaction(physicalDatabase, [
    ...SNAPSHOT_STORES, STORE_NAMES.workspaceVault
  ]);
  const completed = transactionResult(tx, { allowDuringLock: true });
  for (const name of SNAPSHOT_STORES) tx.objectStore(name).clear();
  tx.objectStore(STORE_NAMES.metadata).put({ key: "schemaVersion", value: 5 });
  tx.objectStore(STORE_NAMES.metadata).put({ key: "vaultEnabled", value: true });
  tx.objectStore(STORE_NAMES.workspaceVault).put(encrypted);
  await completed;
}

export async function persistEncryptedWorkspaceSnapshot(db: IDBDatabase): Promise<void> {
  if (!unlockedDatabase || db !== unlockedDatabase || !physicalDatabase || !vaultKey) return;
  flushQueue = flushQueue.catch(() => undefined).then(async () => {
    if (!unlockedDatabase || db !== unlockedDatabase || !physicalDatabase || !vaultKey) return;
    const snapshot = await readSnapshot(db);
    await writeEncryptedSnapshot(snapshot);
  });
  return flushQueue;
}

export async function openUnlockedWorkspaceDatabase(
  physical: IDBDatabase,
  key: CryptoKey
): Promise<IDBDatabase> {
  if (unlockedDatabase || physicalDatabase) {
    throw new Error("The local workspace is already open in this application runtime. Lock it before opening another session.");
  }
  if (typeof window !== "undefined") {
    if (!navigator.locks) throw new Error("This browser does not support exclusive workspace locking. Use a current browser with Web Locks support.");
    let release: (() => void) | null = null;
    let resolveAcquired!: (value: boolean) => void;
    const acquired = new Promise<boolean>(resolve => { resolveAcquired = resolve; });
    void navigator.locks.request("allergenops-workspace-vault", { mode: "exclusive", ifAvailable: true }, lock => {
      if (!lock) { resolveAcquired(false); return; }
      resolveAcquired(true);
      return new Promise<void>(resolve => { release = resolve; });
    }).catch(error => { resolveAcquired(false); console.error("Workspace lock request failed.", error); });
    if (!await acquired) throw new Error("Another AllergenOps tab currently holds the workspace lock. Close it before opening this workspace here.");
    releaseWorkspaceLock = () => release?.();
  }
  physicalDatabase = physical;
  vaultKey = key;
  flushQueue = Promise.resolve();

  let memory: IDBDatabase | null = null;
  try {
    const memoryFactory = new IDBFactory();
    memory = await openAllergenOpsDatabase("allergenops-unlocked-session", memoryFactory);
    const envelope = await readVaultEnvelope(physical);
    if (envelope) {
      const snapshot = await decryptVaultRecord<unknown>(envelope, key);
      if (!isSnapshot(snapshot)) throw new Error("Encrypted workspace snapshot is invalid or unsupported.");
      await writeSnapshot(memory, snapshot);
    } else {
      // One-time migration: load existing plaintext records into the private
      // in-memory database before replacing persistent business stores with ciphertext.
      const legacy = await readSnapshot(physical);
      await writeSnapshot(memory, legacy);
    }
    unlockedDatabase = memory;
    configureWriteCommitHook(persistEncryptedWorkspaceSnapshot);
    openWriteAdmission();
    await persistEncryptedWorkspaceSnapshot(memory);
    return memory;
  } catch (error) {
    if (memory) closeDatabase(memory);
    unlockedDatabase = null;
    physicalDatabase = null;
    vaultKey = null;
    configureWriteCommitHook(null);
    releaseWorkspaceLock?.();
    releaseWorkspaceLock = null;
    throw error;
  }
}

export async function lockUnlockedWorkspaceDatabase(): Promise<void> {
  closeWriteAdmission();
  try {
    // Stop accepting new writes, then wait for every already-created
    // read-write transaction and its encrypted snapshot commit to finish.
    await waitForPendingWriteTransactions();
    // Drain any earlier failed attempt, then make one fresh final snapshot
    // while writes are still closed. This allows a transient storage failure
    // to recover without permanently trapping the session in an unlocked state.
    await flushQueue.catch(() => undefined);
    if (unlockedDatabase) await persistEncryptedWorkspaceSnapshot(unlockedDatabase);
    closeUnlockedWorkspaceDatabase();
  } catch (error) {
    // A failed flush must leave the current session available for recovery.
    openWriteAdmission();
    throw error;
  }
}

export function closeUnlockedWorkspaceDatabase(): void {
  if (unlockedDatabase) closeDatabase(unlockedDatabase);
  unlockedDatabase = null;
  physicalDatabase = null;
  vaultKey = null;
  clearUnlockedVaultKey();
  flushQueue = Promise.resolve();
  configureWriteCommitHook(null);
  releaseWorkspaceLock?.();
  releaseWorkspaceLock = null;
}

if (typeof window !== "undefined") {
  // Flush while the document is still alive when the browser backgrounds it.
  // pagehide remains a final best-effort attempt; it must not be treated as a
  // guaranteed async shutdown hook by browsers.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && unlockedDatabase) {
      void persistEncryptedWorkspaceSnapshot(unlockedDatabase).catch(error =>
        console.error("Encrypted workspace background flush failed.", error)
      );
    }
  });
  window.addEventListener("pagehide", () => {
    if (unlockedDatabase) {
      void persistEncryptedWorkspaceSnapshot(unlockedDatabase).catch(error =>
        console.error("Encrypted workspace final flush failed.", error)
      );
    }
  });
  window.addEventListener("pageshow", event => { if (event.persisted) window.location.reload(); });
}
