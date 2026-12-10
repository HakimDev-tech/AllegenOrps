import { requestResult, STORE_NAMES, transactionResult } from "./database";
import { getUnlockedVaultKey } from "./vault-keyring";
import { hmacAuditPayload, verifyAuditPayload, verifyLegacyAuditPayload } from "./vault-crypto";
export interface AuditChainEntry { sequence?: number; keyVersion?: 1 | 2; eventId: string; previousHash: string; hash: string; canonicalEvent: string; recordedAt: string; }
export interface PreparedAuditEntry { expectedHead: string | null; entry: AuditChainEntry; }
export interface AuditIntegrityReport { valid: boolean; eventCount: number; chainCount: number; errors: string[]; headHash: string | null; }
const ZERO_HASH = "0".repeat(64);
function canonicalize(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${canonicalize(record[key])}`).join(",")}}`;
}
function signedPayload(entry: AuditChainEntry): string {
  return canonicalize({ domain: "allergenops-audit-chain", version: entry.keyVersion ?? 1, sequence: entry.sequence, eventId: entry.eventId, previousHash: entry.previousHash, canonicalEvent: entry.canonicalEvent, recordedAt: entry.recordedAt });
}
export async function prepareAuditEntry(db: IDBDatabase, event: { id: string }): Promise<PreparedAuditEntry> {
  const tx = db.transaction(STORE_NAMES.metadata, "readonly"); const completed = transactionResult(tx);
  const headRecord = await requestResult(tx.objectStore(STORE_NAMES.metadata).get("auditChainHead")) as { key: string; value: { hash: string; sequence: number } } | undefined;
  await completed;
  const previousHash = headRecord?.value.hash ?? ZERO_HASH;
  const entry: AuditChainEntry = { sequence: (headRecord?.value.sequence ?? 0) + 1, keyVersion: 2, eventId: event.id, previousHash, hash: "", canonicalEvent: canonicalize(event), recordedAt: new Date().toISOString() };
  entry.hash = await hmacAuditPayload(signedPayload(entry), getUnlockedVaultKey());
  return { expectedHead: headRecord?.value.hash ?? null, entry };
}
export function appendPreparedAuditEntry(tx: IDBTransaction, prepared: PreparedAuditEntry): void {
  const metadata = tx.objectStore(STORE_NAMES.metadata); const headRequest = metadata.get("auditChainHead");
  headRequest.onsuccess = () => {
    const head = (headRequest.result as { value?: { hash?: string; sequence?: number } } | undefined)?.value;
    if ((head?.hash ?? null) !== prepared.expectedHead || (head?.sequence ?? 0) + 1 !== prepared.entry.sequence) { tx.abort(); return; }
    const add = tx.objectStore(STORE_NAMES.auditChain).add(prepared.entry);
    add.onsuccess = () => metadata.put({ key: "auditChainHead", value: { hash: prepared.entry.hash, sequence: prepared.entry.sequence } });
  };
}
export async function buildAuditChainForRestore(
  events: readonly { id: string; occurredAt?: string }[]
): Promise<{ entries: AuditChainEntry[]; head: { hash: string; sequence: number } | null }> {
  const ordered = [...events].sort((a, b) =>
    (a.occurredAt ?? "").localeCompare(b.occurredAt ?? "") || a.id.localeCompare(b.id)
  );
  const entries: AuditChainEntry[] = [];
  if (ordered.length === 0) return { entries, head: null };

  const key = getUnlockedVaultKey();
  let previousHash = ZERO_HASH;

  for (let index = 0; index < ordered.length; index += 1) {
    const event = ordered[index];
    const entry: AuditChainEntry = {
      sequence: index + 1,
      keyVersion: 2,
      eventId: event.id,
      previousHash,
      hash: "",
      canonicalEvent: canonicalize(event),
      recordedAt: new Date().toISOString()
    };
    entry.hash = await hmacAuditPayload(signedPayload(entry), key);
    entries.push(entry);
    previousHash = entry.hash;
  }

  return {
    entries,
    head: entries.length
      ? { hash: entries[entries.length - 1].hash, sequence: entries.length }
      : null
  };
}

export async function initializeLegacyAuditChain(db: IDBDatabase): Promise<void> {
  const read = db.transaction([STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata], "readonly"); const readCompleted = transactionResult(read);
  const [events, chainCount, headRecord] = await Promise.all([
    requestResult(read.objectStore(STORE_NAMES.audit).getAll()) as Promise<{ id: string; occurredAt?: string }[]>,
    requestResult(read.objectStore(STORE_NAMES.auditChain).count()),
    requestResult(read.objectStore(STORE_NAMES.metadata).get("auditChainHead")) as Promise<{ key: string; value: unknown } | undefined>
  ]);
  await readCompleted; if (chainCount > 0 || headRecord) return;
  const ordered = [...events].sort((a,b)=>(a.occurredAt??"").localeCompare(b.occurredAt??"")||a.id.localeCompare(b.id));
  const prepared: AuditChainEntry[] = []; let previousHash = ZERO_HASH;
  for (let index=0; index<ordered.length; index+=1) {
    const event=ordered[index], canonicalEvent=canonicalize(event);
    const legacyKey=await crypto.subtle.importKey("raw", await crypto.subtle.exportKey("raw", getUnlockedVaultKey()), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    const signature=await crypto.subtle.sign("HMAC",legacyKey,new TextEncoder().encode(`${previousHash}\n${canonicalEvent}`));
    let binary=""; for(const byte of new Uint8Array(signature)) binary+=String.fromCharCode(byte);
    const entry: AuditChainEntry={sequence:index+1,keyVersion:1,eventId:event.id,previousHash,hash:btoa(binary),canonicalEvent,recordedAt:new Date().toISOString()};
    prepared.push(entry); previousHash=entry.hash;
  }
  const write=db.transaction([STORE_NAMES.auditChain,STORE_NAMES.metadata],"readwrite"); const completed=transactionResult(write);
  const chain=write.objectStore(STORE_NAMES.auditChain), countCheck=chain.count(), headCheck=write.objectStore(STORE_NAMES.metadata).get("auditChainHead");
  let checks=0,aborted=false;
  const commit=()=>{checks+=1;if(checks!==2)return;if(countCheck.result!==0||headCheck.result!==undefined){aborted=true;write.abort();return;}
    for(const entry of prepared)chain.add(entry);
    if(prepared.length)write.objectStore(STORE_NAMES.metadata).put({key:"auditChainHead",value:{hash:prepared[prepared.length-1].hash,sequence:prepared.length}});
  };
  countCheck.onsuccess=commit; headCheck.onsuccess=commit;
  try{await completed;}catch(error){if(aborted)return;throw error;}
}
export async function verifyAuditChainSnapshot(
  events: readonly { id: string }[],
  entries: readonly AuditChainEntry[],
  headRecord?: { value?: { hash?: string; sequence?: number } }
): Promise<AuditIntegrityReport> {
  const errors: string[] = [];
  const ordered = [...entries].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
  const eventMap = new Map(events.map(event => [event.id, event]));
  const seenIds = new Set<string>();
  let previousHash = ZERO_HASH;

  for (let index = 0; index < ordered.length; index += 1) {
    const entry = ordered[index];
    const sequence = index + 1;
    if (entry.sequence !== sequence) errors.push(`Chain sequence ${entry.sequence ?? "missing"} is not contiguous.`);
    if (entry.previousHash !== previousHash) errors.push(`Chain link ${sequence} has an unexpected previous hash.`);
    if (seenIds.has(entry.eventId)) errors.push(`Audit event ${entry.eventId} appears more than once in the chain.`);
    seenIds.add(entry.eventId);
    const event = eventMap.get(entry.eventId);
    if (!event || canonicalize(event) !== entry.canonicalEvent) {
      errors.push(`Audit event ${entry.eventId} is missing or differs from its chain entry.`);
    }
    const version = entry.keyVersion ?? 1;
    const authentic = version === 2
      ? await verifyAuditPayload(signedPayload(entry), entry.hash, getUnlockedVaultKey())
      : version === 1
        ? await verifyLegacyAuditPayload(`${previousHash}\\n${entry.canonicalEvent}`, entry.hash, getUnlockedVaultKey())
        : false;
    if (!authentic) errors.push(`Chain entry ${sequence} authentication does not match its content or metadata.`);
    eventMap.delete(entry.eventId);
    previousHash = entry.hash;
  }

  if (eventMap.size) errors.push(`${eventMap.size} audit event(s) have no integrity-chain entry.`);
  if (ordered.length !== events.length) errors.push("Audit event count and integrity-chain count differ.");
  const storedHead = headRecord?.value?.hash ?? null;
  if ((ordered.length ? previousHash : null) !== storedHead) errors.push("Stored audit-chain head does not match the verified chain.");
  if (ordered.length && headRecord?.value?.sequence !== ordered[ordered.length - 1].sequence) {
    errors.push("Stored audit-chain sequence does not match the final chain entry.");
  }
  if (!ordered.length && headRecord?.value?.sequence !== undefined && headRecord.value.sequence !== 0) {
    errors.push("Empty audit chain has a non-zero stored sequence.");
  }

  return { valid: errors.length === 0, eventCount: events.length, chainCount: ordered.length, errors, headHash: storedHead };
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
  return verifyAuditChainSnapshot(events, entries, headRecord);
}
