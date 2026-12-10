import { requestResult, STORE_NAMES, transactionResult } from "./database";
import { getUnlockedVaultKey } from "./vault-keyring";

export type OperatorRole = "ADMIN" | "REVIEWER" | "OPERATOR";
export interface LocalOperator {
  id: string;
  username: string;
  usernameNormalized: string;
  displayName: string;
  role: OperatorRole;
  passwordSalt: string;
  passwordHash: string;
  vaultSalt: string;
  vaultIv: string;
  wrappedVaultKey: string;
  createdAt: string;
  lastLoginAt?: string;
  disabled: boolean;
}
export interface OperatorIdentity {
  id: string;
  username: string;
  displayName: string;
  role: OperatorRole;
}
export interface OperatorSession {
  operator: OperatorIdentity;
  authenticatedAt: string;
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
async function hashPassword(password: string, salt: Uint8Array): Promise<string> {
  if (!crypto.subtle) throw new Error("Secure password hashing is unavailable in this browser.");
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    material,
    256
  );
  return encode(new Uint8Array(bits));
}
async function deriveWrappingKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}
async function wrapVaultKey(password: string, vaultKey: CryptoKey): Promise<{ vaultSalt: string; vaultIv: string; wrappedVaultKey: string }> {
  const vaultSalt = crypto.getRandomValues(new Uint8Array(16));
  const vaultIv = crypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveWrappingKey(password, vaultSalt);
  const rawVaultKey = await crypto.subtle.exportKey("raw", vaultKey);
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: vaultIv, additionalData: encoder.encode("allergenops-operator-vault-key:v1") },
    wrappingKey,
    rawVaultKey
  );
  return { vaultSalt: encode(vaultSalt), vaultIv: encode(vaultIv), wrappedVaultKey: encode(new Uint8Array(wrapped)) };
}
async function unwrapVaultKey(operator: LocalOperator, password: string): Promise<CryptoKey> {
  try {
    const wrappingKey = await deriveWrappingKey(password, decode(operator.vaultSalt));
    const raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(operator.vaultIv), additionalData: encoder.encode("allergenops-operator-vault-key:v1") },
      wrappingKey,
      decode(operator.wrappedVaultKey)
    );
    return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
  } catch {
    throw new Error("Invalid username or password.");
  }
}

function toIdentity(operator: LocalOperator): OperatorIdentity {
  return { id: operator.id, username: operator.username, displayName: operator.displayName, role: operator.role, disabled: operator.disabled };
}
function validateCredentials(username: string, password: string): void {
  if (normalizeUsername(username).length < 3 || normalizeUsername(username).length > 64) {
    throw new Error("Username must contain between 3 and 64 characters.");
  }
  if (password.length < 14 || password.length > 256) {
    throw new Error("Operator passwords must contain between 14 and 256 characters.");
  }
}

export async function hasOperators(db: IDBDatabase): Promise<boolean> {
  const tx = db.transaction(STORE_NAMES.operators, "readonly");
  const completed = transactionResult(tx);
  const count = await requestResult(tx.objectStore(STORE_NAMES.operators).count());
  await completed;
  return count > 0;
}

export async function createFirstAdministrator(
  db: IDBDatabase,
  input: { username: string; displayName: string; password: string }
): Promise<{ operator: OperatorIdentity; vaultKey: CryptoKey }> {
  validateCredentials(input.username, input.password);
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 120) throw new Error("Display name must contain between 1 and 120 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = await hashPassword(input.password, salt);
  const vaultKey = await crypto.subtle.importKey("raw", crypto.getRandomValues(new Uint8Array(32)), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
  const wrappedKey = await wrapVaultKey(input.password, vaultKey);
  const vaultKey = getUnlockedVaultKey();
  const wrappedKey = await wrapVaultKey(input.password, vaultKey);
  const operator: LocalOperator = {
    id: crypto.randomUUID(),
    username: input.username.trim(),
    usernameNormalized: normalizeUsername(input.username),
    displayName,
    role: "ADMIN",
    passwordSalt: encode(salt),
    passwordHash,
    ...wrappedKey,
    createdAt: new Date().toISOString(),
    disabled: false
  };
  const tx = db.transaction(STORE_NAMES.operators, "readwrite");
  const completed = transactionResult(tx);
  const store = tx.objectStore(STORE_NAMES.operators);
  const count = store.count();
  count.onsuccess = () => {
    if (count.result !== 0) {
      tx.abort();
      return;
    }
    store.add(operator);
  };
  try {
    await completed;
  } catch {
    throw new Error("An administrator already exists or the initial account could not be created. Reload and sign in.");
  }
  return { operator: toIdentity(operator), vaultKey };
}

export async function authenticateOperator(
  db: IDBDatabase,
  username: string,
  password: string
): Promise<{ operator: OperatorIdentity; vaultKey: CryptoKey }> {
  const normalized = normalizeUsername(username);
  const tx = db.transaction(STORE_NAMES.operators, "readonly");
  const completed = transactionResult(tx);
  const operator = await requestResult(tx.objectStore(STORE_NAMES.operators).index("by-username").get(normalized)) as LocalOperator | undefined;
  await completed;
  if (!operator || operator.disabled) throw new Error("Invalid username or password.");
  const candidate = await hashPassword(password, decode(operator.passwordSalt));
  const valid = candidate.length === operator.passwordHash.length &&
    crypto.subtle && await crypto.subtle.timingSafeEqual?.(decode(candidate), decode(operator.passwordHash));
  // Web Crypto has no timingSafeEqual API in browsers; compare fixed-length hashes without early exit.
  const expected = decode(operator.passwordHash);
  const actual = decode(candidate);
  let difference = expected.length ^ actual.length;
  for (let index = 0; index < Math.max(expected.length, actual.length); index += 1) {
    difference |= (expected[index] ?? 0) ^ (actual[index] ?? 0);
  }
  if (difference !== 0) throw new Error("Invalid username or password.");
  const vaultKey = await unwrapVaultKey(operator, password);
  const write = db.transaction(STORE_NAMES.operators, "readwrite");
  const writeCompleted = transactionResult(write);
  write.objectStore(STORE_NAMES.operators).put({ ...operator, lastLoginAt: new Date().toISOString() });
  await writeCompleted;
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
  db: IDBDatabase,
  actor: OperatorIdentity,
  input: { username: string; displayName: string; password: string; role: OperatorRole }
): Promise<OperatorIdentity> {
  if (actor.role !== "ADMIN") throw new Error("Only a local administrator can create operator accounts.");
  validateCredentials(input.username, input.password);
  if (!["ADMIN", "REVIEWER", "OPERATOR"].includes(input.role)) throw new Error("Unsupported operator role.");
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 120) throw new Error("Display name must contain between 1 and 120 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const operator: LocalOperator = {
    id: crypto.randomUUID(),
    username: input.username.trim(),
    usernameNormalized: normalizeUsername(input.username),
    displayName,
    role: input.role,
    passwordSalt: encode(salt),
    passwordHash: await hashPassword(input.password, salt),
    ...wrappedKey,
    createdAt: new Date().toISOString(),
    disabled: false
  };
  const tx = db.transaction(STORE_NAMES.operators, "readwrite");
  const completed = transactionResult(tx);
  tx.objectStore(STORE_NAMES.operators).add(operator);
  try {
    await completed;
  } catch {
    throw new Error("This username already exists or the operator account could not be saved.");
  }
  return toIdentity(operator);
}

export async function setOperatorDisabled(
  db: IDBDatabase,
  actor: OperatorIdentity,
  operatorId: string,
  disabled: boolean
): Promise<void> {
  if (actor.role !== "ADMIN") throw new Error("Only a local administrator can change operator access.");
  if (actor.id === operatorId && disabled) throw new Error("An administrator cannot disable their own active account.");
  const read = db.transaction(STORE_NAMES.operators, "readonly");
  const readCompleted = transactionResult(read);
  const target = await requestResult(read.objectStore(STORE_NAMES.operators).get(operatorId)) as LocalOperator | undefined;
  await readCompleted;
  if (!target) throw new Error("Operator account not found.");
  if (target.role === "ADMIN" && disabled) {
    const all = await listOperators(db);
    const enabledAdmins = all.filter(item => item.role === "ADMIN" && !item.disabled && item.id !== operatorId);
    if (enabledAdmins.length === 0) throw new Error("The last administrator account cannot be disabled.");
  }
  const write = db.transaction(STORE_NAMES.operators, "readwrite");
  const completed = transactionResult(write);
  write.objectStore(STORE_NAMES.operators).put({ ...target, disabled });
  await completed;
}
