import { createDurableWriteTransaction, requestResult, STORE_NAMES, transactionResult } from "./database";
import { getUnlockedVaultKey } from "./vault-keyring";

export type OperatorRole = "ADMIN" | "REVIEWER" | "OPERATOR";
export interface LocalOperator {
  id: string; username: string; usernameNormalized: string; displayName: string; role: OperatorRole;
  passwordSalt: string; passwordHash: string; vaultSalt: string; vaultIv: string; wrappedVaultKey: string;
  createdAt: string; lastLoginAt?: string; disabled: boolean;
}
export interface OperatorIdentity {
  id: string; username: string; displayName: string; role: OperatorRole; disabled: boolean;
}
const ITERATIONS = 310_000;
const encoder = new TextEncoder();

function encode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function decode(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}
function normalizeUsername(value: string): string {
  return value.trim().normalize("NFKC").toLocaleLowerCase("en-GB");
}
function validateCredentials(username: string, password: string): void {
  const normalized = normalizeUsername(username);
  if (normalized.length < 3 || normalized.length > 64) throw new Error("Username must contain between 3 and 64 characters.");
  if (password.length < 14 || password.length > 256) throw new Error("Operator passwords must contain between 14 and 256 characters.");
}
async function hashPassword(password: string, salt: Uint8Array): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, material, 256
  );
  return new Uint8Array(bits);
}
function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  let difference = left.length ^ right.length;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}
async function deriveWrappingKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, material,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}
async function wrapVaultKey(password: string, vaultKey: CryptoKey): Promise<{ vaultSalt: string; vaultIv: string; wrappedVaultKey: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveWrappingKey(password, salt);
  const raw = await crypto.subtle.exportKey("raw", vaultKey);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode("allergenops-operator-vault-key:v1") },
    wrappingKey, raw
  );
  return { vaultSalt: encode(salt), vaultIv: encode(iv), wrappedVaultKey: encode(new Uint8Array(ciphertext)) };
}
async function unwrapVaultKey(operator: LocalOperator, password: string): Promise<CryptoKey> {
  try {
    const wrappingKey = await deriveWrappingKey(password, decode(operator.vaultSalt));
    const raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(operator.vaultIv), additionalData: encoder.encode("allergenops-operator-vault-key:v1") },
      wrappingKey, decode(operator.wrappedVaultKey)
    );
    return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
  } catch {
    throw new Error("Invalid username or password.");
  }
}
function toIdentity(operator: LocalOperator): OperatorIdentity {
  return { id: operator.id, username: operator.username, displayName: operator.displayName, role: operator.role, disabled: operator.disabled };
}
function isActiveAdministrator(operator: LocalOperator | undefined, actor: OperatorIdentity): boolean {
  return Boolean(operator && operator.id === actor.id && operator.role === "ADMIN" && !operator.disabled);
}

export async function hasOperators(db: IDBDatabase): Promise<boolean> {
  const tx = db.transaction(STORE_NAMES.operators, "readonly");
  const completed = transactionResult(tx);
  const count = await requestResult(tx.objectStore(STORE_NAMES.operators).count());
  await completed;
  return count > 0;
}

export async function createFirstAdministrator(
  db: IDBDatabase, input: { username: string; displayName: string; password: string }
): Promise<{ operator: OperatorIdentity; vaultKey: CryptoKey }> {
  validateCredentials(input.username, input.password);
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 120) throw new Error("Display name must contain between 1 and 120 characters.");
  const passwordSalt = crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = encode(await hashPassword(input.password, passwordSalt));
  const vaultKey = await crypto.subtle.importKey(
    "raw", crypto.getRandomValues(new Uint8Array(32)), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]
  );
  const wrapped = await wrapVaultKey(input.password, vaultKey);
  const operator: LocalOperator = {
    id: crypto.randomUUID(), username: input.username.trim(), usernameNormalized: normalizeUsername(input.username),
    displayName, role: "ADMIN", passwordSalt: encode(passwordSalt), passwordHash, ...wrapped,
    createdAt: new Date().toISOString(), disabled: false
  };
  const tx = createDurableWriteTransaction(db, STORE_NAMES.operators);
  const completed = transactionResult(tx);
  const store = tx.objectStore(STORE_NAMES.operators);
  const count = store.count();
  count.onsuccess = () => {
    if (count.result !== 0) { tx.abort(); return; }
    store.add(operator);
  };
  try { await completed; }
  catch { throw new Error("An administrator already exists or the initial account could not be created. Reload and sign in."); }
  return { operator: toIdentity(operator), vaultKey };
}

export async function authenticateOperator(
  db: IDBDatabase, username: string, password: string
): Promise<{ operator: OperatorIdentity; vaultKey: CryptoKey }> {
  const tx = db.transaction(STORE_NAMES.operators, "readonly");
  const completed = transactionResult(tx);
  const operator = await requestResult(
    tx.objectStore(STORE_NAMES.operators).index("by-username").get(normalizeUsername(username))
  ) as LocalOperator | undefined;
  await completed;
  if (!operator || operator.disabled) throw new Error("Invalid username or password.");
  const candidate = await hashPassword(password, decode(operator.passwordSalt));
  if (!equalBytes(candidate, decode(operator.passwordHash))) throw new Error("Invalid username or password.");
  const vaultKey = await unwrapVaultKey(operator, password);
  const write = createDurableWriteTransaction(db, STORE_NAMES.operators);
  const writeCompleted = transactionResult(write);
  const store = write.objectStore(STORE_NAMES.operators);
  const currentRequest = store.get(operator.id);
  let authenticationInvalidated = false;
  currentRequest.onsuccess = () => {
    const current = currentRequest.result as LocalOperator | undefined;
    if (!current || current.disabled || current.passwordSalt !== operator.passwordSalt ||
        current.passwordHash !== operator.passwordHash || current.vaultSalt !== operator.vaultSalt ||
        current.vaultIv !== operator.vaultIv || current.wrappedVaultKey !== operator.wrappedVaultKey) {
      authenticationInvalidated = true;
      write.abort();
      return;
    }
    store.put({ ...current, lastLoginAt: new Date().toISOString() });
  };
  try { await writeCompleted; }
  catch (error) {
    if (authenticationInvalidated) throw new Error("Invalid username or password.");
    throw error;
  }
  return { operator: toIdentity(operator), vaultKey };
}

export async function listOperators(db: IDBDatabase): Promise<OperatorIdentity[]> {
  const tx = db.transaction(STORE_NAMES.operators, "readonly");
  const completed = transactionResult(tx);
  const values = await requestResult(tx.objectStore(STORE_NAMES.operators).getAll()) as LocalOperator[];
  await completed;
  return values.map(toIdentity).sort((a, b) => a.username.localeCompare(b.username));
}

export async function addOperator(
  db: IDBDatabase, actor: OperatorIdentity,
  input: { username: string; displayName: string; password: string; role: OperatorRole }
): Promise<OperatorIdentity> {
  if (actor.role !== "ADMIN" || actor.disabled) throw new Error("Only an active local administrator can create operator accounts.");
  validateCredentials(input.username, input.password);
  if (!["ADMIN", "REVIEWER", "OPERATOR"].includes(input.role)) throw new Error("Unsupported operator role.");
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 120) throw new Error("Display name must contain between 1 and 120 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const wrapped = await wrapVaultKey(input.password, getUnlockedVaultKey());
  const operator: LocalOperator = {
    id: crypto.randomUUID(), username: input.username.trim(), usernameNormalized: normalizeUsername(input.username),
    displayName, role: input.role, passwordSalt: encode(salt),
    passwordHash: encode(await hashPassword(input.password, salt)), ...wrapped,
    createdAt: new Date().toISOString(), disabled: false
  };
  const tx = createDurableWriteTransaction(db, STORE_NAMES.operators);
  const completed = transactionResult(tx);
  const store = tx.objectStore(STORE_NAMES.operators);
  let authorizationFailure = false;
  const actorRequest = store.get(actor.id);
  actorRequest.onsuccess = () => {
    if (!isActiveAdministrator(actorRequest.result as LocalOperator | undefined, actor)) {
      authorizationFailure = true;
      tx.abort();
      return;
    }
    store.add(operator);
  };
  try { await completed; }
  catch {
    if (authorizationFailure) throw new Error("Administrator access changed. Sign in again before managing operator accounts.");
    throw new Error("This username already exists or the operator account could not be saved.");
  }
  return toIdentity(operator);
}

export async function setOperatorDisabled(
  db: IDBDatabase, actor: OperatorIdentity, operatorId: string, disabled: boolean
): Promise<void> {
  if (actor.role !== "ADMIN" || actor.disabled) throw new Error("Only an active local administrator can change operator access.");
  if (actor.id === operatorId && disabled) throw new Error("An administrator cannot disable their own active account.");
  const write = createDurableWriteTransaction(db, STORE_NAMES.operators);
  const completed = transactionResult(write);
  const store = write.objectStore(STORE_NAMES.operators);
  const allRequest = store.getAll();
  let failure: string | null = null;
  allRequest.onsuccess = () => {
    const all = allRequest.result as LocalOperator[];
    const currentActor = all.find(item => item.id === actor.id);
    if (!isActiveAdministrator(currentActor, actor)) {
      failure = "Administrator access changed. Sign in again before managing operator accounts.";
      write.abort();
      return;
    }
    const target = all.find(item => item.id === operatorId);
    if (!target) {
      failure = "Operator account not found.";
      write.abort();
      return;
    }
    if (target.role === "ADMIN" && disabled &&
        !all.some(item => item.id !== operatorId && item.role === "ADMIN" && !item.disabled)) {
      failure = "The last administrator account cannot be disabled.";
      write.abort();
      return;
    }
    store.put({ ...target, disabled });
  };
  try { await completed; }
  catch (error) {
    if (failure) throw new Error(failure);
    throw error;
  }
}
