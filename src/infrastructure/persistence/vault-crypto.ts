const PBKDF2_ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export interface VaultEnvelope {
  format: "allergenops-vault-record";
  version: 1;
  id: string;
  salt: string;
  iv: string;
  ciphertext: string;
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function unbase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function requireCrypto(): void {
  if (!globalThis.crypto?.subtle || typeof btoa !== "function" || typeof atob !== "function") {
    throw new Error("Local cryptographic protection requires Web Crypto in a secure browser context (HTTPS or localhost).");
  }
}

export async function deriveVaultKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  requireCrypto();
  if (passphrase.length < 14) throw new Error("The workspace passphrase must contain at least 14 characters.");
  const material = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function createVaultVerifier(passphrase: string): Promise<{ salt: string; verifier: string }> {
  requireCrypto();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const key = await deriveVaultKey(passphrase, salt);
  const verifier = await crypto.subtle.sign("HMAC", await deriveHmacKey(key), encoder.encode("allergenops-vault-verifier-v1"));
  return { salt: base64(salt), verifier: base64(new Uint8Array(verifier)) };
}

async function deriveHmacKey(key: CryptoKey): Promise<CryptoKey> {
  const raw = await crypto.subtle.exportKey("raw", key);
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function unlockVaultKey(passphrase: string, saltBase64: string, expectedVerifier: string): Promise<CryptoKey> {
  requireCrypto();
  const key = await deriveVaultKey(passphrase, unbase64(saltBase64));
  const hmacKey = await deriveHmacKey(key);
  const valid = await crypto.subtle.verify(
    "HMAC", hmacKey, unbase64(expectedVerifier), encoder.encode("allergenops-vault-verifier-v1")
  );
  if (!valid) throw new Error("Incorrect workspace passphrase.");
  return key;
}

export async function encryptVaultRecord<T>(id: string, value: T, key: CryptoKey): Promise<VaultEnvelope> {
  requireCrypto();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const material = await crypto.subtle.importKey("raw", await crypto.subtle.exportKey("raw", key), "PBKDF2", false, ["deriveKey"]);
  const recordKey = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 1 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
  const additionalData = encoder.encode(`allergenops-vault-record:v1:${id}`);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData, tagLength: 128 },
    recordKey,
    encoder.encode(JSON.stringify(value))
  );
  return { format: "allergenops-vault-record", version: 1, id, salt: base64(salt), iv: base64(iv), ciphertext: base64(new Uint8Array(ciphertext)) };
}

export async function decryptVaultRecord<T>(envelope: VaultEnvelope, key: CryptoKey): Promise<T> {
  requireCrypto();
  if (envelope.format !== "allergenops-vault-record" || envelope.version !== 1 ||
      !envelope.id || unbase64(envelope.salt).length !== SALT_BYTES || unbase64(envelope.iv).length !== IV_BYTES) {
    throw new Error("Encrypted workspace record is malformed or unsupported.");
  }
  const material = await crypto.subtle.importKey("raw", await crypto.subtle.exportKey("raw", key), "PBKDF2", false, ["deriveKey"]);
  const recordKey = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: unbase64(envelope.salt), iterations: 1 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unbase64(envelope.iv), additionalData: encoder.encode(`allergenops-vault-record:v1:${envelope.id}`), tagLength: 128 },
      recordKey,
      unbase64(envelope.ciphertext)
    );
    return JSON.parse(decoder.decode(plaintext)) as T;
  } catch {
    throw new Error("Workspace record authentication failed. The data may have been modified or the key is incorrect.");
  }
}

export async function hmacAuditPayload(payload: string, key: CryptoKey): Promise<string> {
  requireCrypto();
  const hmacKey = await deriveHmacKey(key);
  return base64(new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, encoder.encode(payload))));
}

export async function verifyAuditPayload(payload: string, signature: string, key: CryptoKey): Promise<boolean> {
  requireCrypto();
  const hmacKey = await deriveHmacKey(key);
  return crypto.subtle.verify("HMAC", hmacKey, unbase64(signature), encoder.encode(payload));
}

export function randomSalt(): string {
  requireCrypto();
  return base64(crypto.getRandomValues(new Uint8Array(SALT_BYTES)));
}
