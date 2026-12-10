const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
export interface VaultEnvelope { format: "allergenops-vault-record"; version: 1; id: string; iv: string; ciphertext: string; }
function encode(bytes: Uint8Array): string { let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary); }
function decode(value: string): Uint8Array { const binary = atob(value); return Uint8Array.from(binary, character => character.charCodeAt(0)); }
function requireCrypto(): void {
  if (!globalThis.crypto?.subtle || typeof btoa !== "function" || typeof atob !== "function") throw new Error("Workspace encryption requires Web Crypto in a secure browser context (HTTPS or localhost).");
}
export async function encryptVaultRecord<T>(id: string, value: T, key: CryptoKey): Promise<VaultEnvelope> {
  requireCrypto(); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(`allergenops-vault-record:v1:${id}`), tagLength: 128 }, key, encoder.encode(JSON.stringify(value)));
  return { format: "allergenops-vault-record", version: 1, id, iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) };
}
export async function decryptVaultRecord<T>(envelope: VaultEnvelope, key: CryptoKey): Promise<T> {
  requireCrypto();
  if (envelope.format !== "allergenops-vault-record" || envelope.version !== 1 || !envelope.id || decode(envelope.iv).length !== 12 || !envelope.ciphertext) throw new Error("Encrypted workspace record is malformed or unsupported.");
  try {
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(envelope.iv), additionalData: encoder.encode(`allergenops-vault-record:v1:${envelope.id}`), tagLength: 128 }, key, decode(envelope.ciphertext));
    return JSON.parse(decoder.decode(plaintext)) as T;
  } catch { throw new Error("Workspace record authentication failed. The data may have been modified or the key is incorrect."); }
}
async function deriveAuditHmacKey(key: CryptoKey): Promise<CryptoKey> {
  requireCrypto();
  const raw = await crypto.subtle.exportKey("raw", key);
  const material = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: encoder.encode("AllergenOps/audit-integrity/HKDF/v2"), info: encoder.encode("HMAC-SHA-256/audit-chain") }, material, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign", "verify"]);
}
async function deriveLegacyAuditHmacKey(key: CryptoKey): Promise<CryptoKey> {
  const raw = await crypto.subtle.exportKey("raw", key);
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export async function hmacAuditPayload(payload: string, key: CryptoKey): Promise<string> {
  return encode(new Uint8Array(await crypto.subtle.sign("HMAC", await deriveAuditHmacKey(key), encoder.encode(payload))));
}
export async function verifyAuditPayload(payload: string, signature: string, key: CryptoKey): Promise<boolean> {
  try { return await crypto.subtle.verify("HMAC", await deriveAuditHmacKey(key), decode(signature), encoder.encode(payload)); } catch { return false; }
}
export async function verifyLegacyAuditPayload(payload: string, signature: string, key: CryptoKey): Promise<boolean> {
  try { return await crypto.subtle.verify("HMAC", await deriveLegacyAuditHmacKey(key), decode(signature), encoder.encode(payload)); } catch { return false; }
}
