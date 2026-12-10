import { requestResult, STORE_NAMES, transactionResult } from "./database";
import { getUnlockedVaultKey } from "./vault-keyring";
import { hmacAuditPayload, verifyAuditPayload } from "./vault-crypto";

export interface AuditChainEntry {
  sequence?: number;
  eventId: string;
  previousHash: string;
  hash: string;
  canonicalEvent: string;
  recordedAt: string;
}
export interface PreparedAuditEntry {
  expectedHead: string | null;
  entry: AuditChainEntry;
}
export interface AuditIntegrityReport {
  valid: boolean;
  eventCount: number;
  chainCount: number;
  errors: string[];
  headHash: string | null;
}
const ZERO_HASH = "0".repeat(64);

function canonicalize(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${canonicalize(record[key])}`).join(",")}}`;
}
export async function prepareAuditEntry(db: IDBDatabase, event: { id: string; [key: string]: unknown }): Promise<PreparedAuditEntry> {
  const tx = db.transaction(STORE_NAMES.metadata, "readonly");
  const completed = transactionResult(tx);
  const headRecord = await requestResult(tx.objectStore(STORE_NAMES.metadata).get("auditChainHead")) as { key: string; value: { hash: string; sequence: number } } | undefined;
  await completed;
  const previousHash = headRecord?.value.hash ?? ZERO_HASH;
  const canonicalEvent = canonicalize(event);
  const hash = await hmacAuditPayload(`${previousHash}\n${canonicalEvent}`, getUnlockedVaultKey());
  return {
    expectedHead: headRecord?.value.hash ?? null,
    entry: { eventId: event.id, previousHash, hash, canonicalEvent, recordedAt: new Date().toISOString() }
  };
}

/**
 * Must be called synchronously inside the same readwrite transaction that writes
 * the corresponding business change and audit event. A concurrent writer that
 * observed a stale head aborts rather than forking the chain.
 */
export function appendPreparedAuditEntry(tx: IDBTransaction, prepared: PreparedAuditEntry): void {
  const metadata = tx.objectStore(STORE_NAMES.metadata);
  const headRequest = metadata.get("auditChainHead");
  headRequest.onsuccess = () => {
    const current = (headRequest.result as { value?: { hash?: string } } | undefined)?.value?.hash ?? null;
    if (current !== prepared.expectedHead) {
      tx.abort();
      return;
    }
    const add = tx.objectStore(STORE_NAMES.auditChain).add(prepared.entry);
    add.onsuccess = () => {
      metadata.put({
        key: "auditChainHead",
        value: { hash: prepared.entry.hash, sequence: add.result as number }
      });
    };
  };
}

export async function initializeLegacyAuditChain(db: IDBDatabase): Promise<void> {
  const read = db.transaction([STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata], "readonly");
  const readCompleted = transactionResult(read);
  const [events, chainCount, headRecord] = await Promise.all([
    requestResult(read.objectStore(STORE_NAMES.audit).getAll()) as Promise<{ id: string; occurredAt?: string }[]>,
    requestResult(read.objectStore(STORE_NAMES.auditChain).count()),
    requestResult(read.objectStore(STORE_NAMES.metadata).get("auditChainHead")) as Promise<{ key: string; value: unknown } | undefined>
  ]);
  await readCompleted;
  if (chainCount > 0 || headRecord) return;
  const ordered = [...events].sort((a, b) =>
    (a.occurredAt ?? "").localeCompare(b.occurredAt ?? "") || a.id.localeCompare(b.id)
  );
  const prepared: AuditChainEntry[] = [];
  let previousHash = ZERO_HASH;
  for (const event of ordered) {
    const canonicalEvent = canonicalize(event);
    const hash = await hmacAuditPayload(`${previousHash}\n${canonicalEvent}`, getUnlockedVaultKey());
    prepared.push({ eventId: event.id, previousHash, hash, canonicalEvent, recordedAt: new Date().toISOString() });
    previousHash = hash;
  }
  const write = db.transaction([STORE_NAMES.auditChain, STORE_NAMES.metadata], "readwrite");
  const completed = transactionResult(write);
  const chain = write.objectStore(STORE_NAMES.auditChain);
  const countCheck = chain.count();
  const headCheck = write.objectStore(STORE_NAMES.metadata).get("auditChainHead");
  let checks = 0;
  let aborted = false;
  const commit = (): void => {
    checks += 1;
    if (checks !== 2) return;
    if (countCheck.result !== 0 || headCheck.result !== undefined) {
      aborted = true;
      write.abort();
      return;
    }
    for (const entry of prepared) chain.add(entry);
    if (prepared.length > 0) {
      write.objectStore(STORE_NAMES.metadata).put({
        key: "auditChainHead",
        value: { hash: prepared[prepared.length - 1].hash, sequence: prepared.length }
      });
    }
  };
  countCheck.onsuccess = commit;
  headCheck.onsuccess = commit;
  try {
    await completed;
  } catch (error) {
    if (aborted) return;
    throw error;
  }
}

export async function verifyAuditChain(db: IDBDatabase): Promise<AuditIntegrityReport> {
  const tx = db.transaction([STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata], "readonly");
  const completed = transactionResult(tx);
  const [events, entries, headRecord] = await Promise.all([
    requestResult(tx.objectStore(STORE_NAMES.audit).getAll()) as Promise<{ id: string }[]>,
    requestResult(tx.objectStore(STORE_NAMES.auditChain).getAll()) as Promise<AuditChainEntry[]>,
    requestResult(tx.objectStore(STORE_NAMES.metadata).get("auditChainHead")) as Promise<{ value?: { hash?: string; sequence?: number } } | undefined>
  ]);
  await completed;
  const errors: string[] = [];
  const ordered = entries.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
  const eventMap = new Map(events.map(event => [event.id, event]));
  let previousHash = ZERO_HASH;
  for (let index = 0; index < ordered.length; index += 1) {
    const entry = ordered[index];
    if (entry.sequence !== index + 1) errors.push(`Chain sequence ${entry.sequence ?? "missing"} is not contiguous.`);
    if (entry.previousHash !== previousHash) errors.push(`Chain link ${index + 1} has an unexpected previous hash.`);
    const authentic = await verifyAuditPayload(`${previousHash}\n${entry.canonicalEvent}`, entry.hash, getUnlockedVaultKey());
    if (!authentic) errors.push(`Chain entry ${index + 1} authentication does not match its content.`);
    const event = eventMap.get(entry.eventId);
    if (!event || canonicalize(event) !== entry.canonicalEvent) errors.push(`Audit event ${entry.eventId} is missing or differs from its chain entry.`);
    eventMap.delete(entry.eventId);
    previousHash = entry.hash;
  }
  if (eventMap.size > 0) errors.push(`${eventMap.size} audit event(s) have no integrity-chain entry.`);
  if (ordered.length !== events.length) errors.push("Audit event count and integrity-chain count differ.");
  const storedHead = headRecord?.value?.hash ?? null;
  if ((ordered.length ? previousHash : null) !== storedHead) errors.push("Stored audit-chain head does not match the verified chain.");
  if (ordered.length > 0 && headRecord?.value?.sequence !== ordered[ordered.length - 1].sequence) errors.push("Stored audit-chain sequence does not match the final chain entry.");
  return {
    valid: errors.length === 0,
    eventCount: events.length,
    chainCount: ordered.length,
    errors,
    headHash: storedHead
  };
}
