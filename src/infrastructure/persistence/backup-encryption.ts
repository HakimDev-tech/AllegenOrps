import { z } from "zod";
import type { WorkspaceBackup } from "./backup";

const ENVELOPE_FORMAT = "allergenops-encrypted-backup";
const ENVELOPE_VERSION = 1;
const PBKDF2_ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

const encryptedEnvelopeSchema = z.object({
  format: z.literal(ENVELOPE_FORMAT),
  formatVersion: z.literal(ENVELOPE_VERSION),
  algorithm: z.literal("AES-256-GCM"),
  kdf: z.literal("PBKDF2-SHA-256"),
  iterations: z.literal(PBKDF2_ITERATIONS),
  salt: z.string().min(20).max(64),
  iv: z.string().min(16).max(32),
  ciphertext: z.string().min(1).max(36_000_000)
}).strict();

export interface EncryptedWorkspaceBackup {
  format: typeof ENVELOPE_FORMAT;
  formatVersion: typeof ENVELOPE_VERSION;
  algorithm: "AES-256-GCM";
  kdf: "PBKDF2-SHA-256";
  iterations: typeof PBKDF2_ITERATIONS;
  salt: string;
  iv: string;
  ciphertext: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function deriveEncryptionKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

function requireWebCrypto(): void {
  if (!globalThis.crypto?.subtle || typeof btoa !== "function" || typeof atob !== "function") {
    throw new Error("Secure backup encryption is unavailable in this browser context. Use a supported browser over HTTPS or localhost.");
  }
}

export function isEncryptedWorkspaceBackup(input: unknown): boolean {
  return typeof input === "object" && input !== null &&
    "format" in input && input.format === ENVELOPE_FORMAT;
}

export async function encryptWorkspaceBackup(
  backup: WorkspaceBackup,
  passphrase: string
): Promise<EncryptedWorkspaceBackup> {
  requireWebCrypto();
  if (passphrase.length < 12) {
    throw new Error("Use a backup passphrase of at least 12 characters.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveEncryptionKey(passphrase, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(backup));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  return {
    format: ENVELOPE_FORMAT,
    formatVersion: ENVELOPE_VERSION,
    algorithm: "AES-256-GCM",
    kdf: "PBKDF2-SHA-256",
    iterations: PBKDF2_ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted))
  };
}

export async function decryptWorkspaceBackup(
  input: unknown,
  passphrase: string
): Promise<WorkspaceBackup> {
  requireWebCrypto();
  const parsed = encryptedEnvelopeSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Encrypted backup envelope is invalid or uses an unsupported format.");
  }
  if (passphrase.length < 1) throw new Error("Enter the backup passphrase.");
  try {
    const salt = fromBase64(parsed.data.salt);
    const iv = fromBase64(parsed.data.iv);
    if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) {
      throw new Error("Invalid cryptographic parameters.");
    }
    const key = await deriveEncryptionKey(passphrase, salt);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      fromBase64(parsed.data.ciphertext)
    );
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
    return JSON.parse(decoded) as WorkspaceBackup;
  } catch {
    throw new Error("Unable to decrypt this backup. Check the passphrase or file integrity.");
  }
}

export function downloadEncryptedWorkspaceBackup(backup: EncryptedWorkspaceBackup, exportedAt: string): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  if (blob.size > 25 * 1024 * 1024) {
    throw new Error("This encrypted workspace backup exceeds the 25 MB restore limit. Reduce the stored history before exporting.");
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `allergenops-encrypted-backup-${exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
