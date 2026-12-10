import { z } from "zod";
import { ENGLAND_PROFILE } from "../../domain/allergens/catalog";
import { crossContactRevisionSchema } from "../../domain/cross-contact/cross-contact.schema";
import { ingredientRevisionSchema } from "../../domain/ingredients/ingredient.schema";
import { recipeRevisionSchema } from "../../domain/recipes/recipe.schema";
import { createDurableWriteTransaction, requestResult, STORE_NAMES, transactionResult } from "./database";
import { buildAuditChainForRestore, verifyAuditChainSnapshot } from "./audit-integrity";

const FORMAT = "allergenops-backup";
const FORMAT_VERSION = 2;

const auditEventSchema = z.object({
  id: z.uuid(),
  type: z.enum([
    "INGREDIENT_VERIFIED", "INGREDIENT_REJECTED", "RECIPE_SUBMITTED",
    "RECIPE_APPROVED", "RECIPE_REJECTED", "INGREDIENT_CREATED",
    "RECIPE_CREATED", "RECIPE_RECALCULATED", "RECIPE_REVISED", "INGREDIENT_CHANGE_IMPACT_APPLIED",
    "CROSS_CONTACT_CREATED", "CROSS_CONTACT_REVISED", "CROSS_CONTACT_ACTIVATED", "CROSS_CONTACT_RETIRED"
  ]),
  revisionId: z.uuid(),
  reviewerId: z.string().trim().min(1),
  occurredAt: z.iso.datetime({ offset: true }),
  reason: z.string().max(2000).optional()
}).strict().superRefine((event, ctx) => {
  if (event.id === event.revisionId) {
    ctx.addIssue({ code: "custom", message: "Audit event ID must differ from its revision ID.", path: ["id"] });
  }
  const rejected = event.type === "INGREDIENT_REJECTED" || event.type === "RECIPE_REJECTED";
  if (rejected && !event.reason?.trim()) {
    ctx.addIssue({ code: "custom", message: "Rejected audit events require a reason.", path: ["reason"] });
  }
  if (!rejected && event.reason !== undefined) {
    ctx.addIssue({ code: "custom", message: "Only rejected audit events may contain a reason.", path: ["reason"] });
  }
});

const metadataSchema = z.object({
  key: z.string().min(1).max(120),
  value: z.unknown()
}).strict();

const profileSchema = z.object({
  id: z.literal(ENGLAND_PROFILE.id),
  jurisdiction: z.literal(ENGLAND_PROFILE.jurisdiction),
  version: z.literal(ENGLAND_PROFILE.version)
}).strict();

const backupSchemaV2 = z.object({
  format: z.literal(FORMAT),
  formatVersion: z.literal(2),
  exportedAt: z.iso.datetime({ offset: true }),
  profile: profileSchema,
  data: z.object({
    ingredientRevisions: z.array(z.unknown()).max(50000),
    recipeRevisions: z.array(z.unknown()).max(50000),
    crossContactRevisions: z.array(z.unknown()).max(50000),
    auditEvents: z.array(z.unknown()).max(200000),
    metadata: z.array(metadataSchema).max(1000)
  }).strict()
}).strict();

const backupSchemaV1 = z.object({
  format: z.literal(FORMAT),
  formatVersion: z.literal(1),
  exportedAt: z.iso.datetime({ offset: true }),
  profile: profileSchema,
  data: z.object({
    ingredientRevisions: z.array(z.unknown()).max(50000),
    recipeRevisions: z.array(z.unknown()).max(50000),
    auditEvents: z.array(z.unknown()).max(200000),
    metadata: z.array(metadataSchema).max(1000)
  }).strict()
}).strict();

export interface WorkspaceBackup {
  format: typeof FORMAT;
  formatVersion: typeof FORMAT_VERSION;
  exportedAt: string;
  profile: {
    id: typeof ENGLAND_PROFILE.id;
    jurisdiction: typeof ENGLAND_PROFILE.jurisdiction;
    version: typeof ENGLAND_PROFILE.version;
  };
  data: {
    ingredientRevisions: unknown[];
    recipeRevisions: unknown[];
    crossContactRevisions: unknown[];
    auditEvents: unknown[];
    metadata: { key: string; value: unknown }[];
  };
}

export interface BackupSummary {
  ingredientRevisions: number;
  recipeRevisions: number;
  crossContactRevisions: number;
  auditEvents: number;
  metadataRecords: number;
  exportedAt: string;
}

function normalizeLegacyBackup(input: unknown): unknown {
  const legacy = backupSchemaV1.safeParse(input);
  if (!legacy.success) return input;
  const legacySchemaVersion = legacy.data.data.metadata.find(item => item.key === "schemaVersion");
  if (legacySchemaVersion?.value !== 2) return input;
  const metadata = legacy.data.data.metadata.map(item =>
    item.key === "schemaVersion" ? { ...item, value: 5 } : item
  );
  return {
    ...legacy.data,
    formatVersion: 2,
    data: {
      ...legacy.data.data,
      crossContactRevisions: [],
      metadata
    }
  };
}

function parseBackup(input: unknown): WorkspaceBackup {
  let normalized = normalizeLegacyBackup(input);
  const current = backupSchemaV2.safeParse(normalized);
  if (current.success && [3, 4].includes(current.data.data.metadata.find(item => item.key === "schemaVersion")?.value as number)) {
    normalized = { ...current.data, data: { ...current.data.data, metadata: current.data.data.metadata.map(item => item.key === "schemaVersion" ? { ...item, value: 5 } : item) } };
  }
  const envelope = backupSchemaV2.safeParse(normalized);
  if (!envelope.success) {
    throw new Error("Backup file is invalid or uses an unsupported format.");
  }

  const ingredients = envelope.data.data.ingredientRevisions.map((value, index) => {
    const parsed = ingredientRevisionSchema.safeParse(value);
    if (!parsed.success) throw new Error(`Backup contains an invalid ingredient revision at index ${index}.`);
    return parsed.data;
  });
  const recipes = envelope.data.data.recipeRevisions.map((value, index) => {
    const parsed = recipeRevisionSchema.safeParse(value);
    if (!parsed.success) throw new Error(`Backup contains an invalid recipe revision at index ${index}.`);
    return parsed.data;
  });
  const crossContacts = envelope.data.data.crossContactRevisions.map((value, index) => {
    const parsed = crossContactRevisionSchema.safeParse(value);
    if (!parsed.success) throw new Error(`Backup contains an invalid cross-contact revision at index ${index}.`);
    return parsed.data;
  });
  const events = envelope.data.data.auditEvents.map((value, index) => {
    const parsed = auditEventSchema.safeParse(value);
    if (!parsed.success) throw new Error(`Backup contains an invalid audit event at index ${index}.`);
    return parsed.data;
  });

  const unique = (values: readonly string[]): boolean => new Set(values).size === values.length;
  const metadata = envelope.data.data.metadata.filter(item => item.key !== "auditChainHead");
  const revisionIds = [
    ...ingredients.map(item => item.id),
    ...recipes.map(item => item.id),
    ...crossContacts.map(item => item.id)
  ];
  if (!unique(revisionIds) ||
      !unique(events.map(item => item.id)) ||
      !unique(metadata.map(item => item.key))) {
    throw new Error("Backup contains duplicate record identifiers.");
  }
  if (!unique(ingredients.map(item => `${item.ingredientId}:${item.version}`)) ||
      !unique(recipes.map(item => `${item.recipeId}:${item.version}`)) ||
      !unique(crossContacts.map(item => `${item.recordId}:${item.version}`))) {
    throw new Error("Backup contains duplicate aggregate versions.");
  }
  const schemaMetadata = metadata.find(item => item.key === "schemaVersion");
  if (schemaMetadata?.value !== 5) {
    throw new Error("Backup is missing the supported IndexedDB schema version marker.");
  }

  const ingredientIds = new Set(ingredients.map(item => item.id));
  const recipeIds = new Set(recipes.map(item => item.id));
  const crossContactIds = new Set(crossContacts.map(item => item.id));
  const recipeAggregateIds = new Set(recipes.map(item => item.recipeId));
  const allRevisionIds = new Set(revisionIds);
  const recipeById = new Map(recipes.map(item => [item.id, item] as const));
  for (const recipe of recipes) {
    for (const line of recipe.lines) {
      const exists = line.kind === "INGREDIENT"
        ? ingredientIds.has(line.ingredientRevisionId)
        : recipeIds.has(line.recipeRevisionId);
      if (!exists) throw new Error(`Backup contains a broken dependency in recipe revision ${recipe.id}.`);
      if (line.kind === "SUB_RECIPE" && line.recipeRevisionId === recipe.id) {
        throw new Error("Backup contains a recipe that references itself.");
      }
      if (line.kind === "SUB_RECIPE" && recipeById.get(line.recipeRevisionId)?.recipeId === recipe.recipeId) {
        throw new Error("Backup contains a recipe that references another revision of the same recipe aggregate.");
      }
    }
  }
  for (const record of crossContacts) {
    if (record.scope === "RECIPE" && !recipeAggregateIds.has(record.recipeId!)) {
      throw new Error(`Backup contains a cross-contact record linked to a missing recipe: ${record.id}.`);
    }
  }
  for (const event of events) {
    if (!allRevisionIds.has(event.revisionId)) {
      throw new Error(`Backup contains an audit event with a missing revision reference: ${event.id}.`);
    }
    const expectedKind = event.type.startsWith("INGREDIENT_")
      ? "ingredient"
      : event.type.startsWith("RECIPE_")
        ? "recipe"
        : "cross-contact";
    const matchesExpectedKind = expectedKind === "ingredient"
      ? ingredientIds.has(event.revisionId)
      : expectedKind === "recipe"
        ? recipeIds.has(event.revisionId)
        : crossContactIds.has(event.revisionId);
    if (!matchesExpectedKind) {
      throw new Error(`Backup contains an audit event whose type does not match its revision: ${event.id}.`);
    }
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  for (const recipe of recipes) {
    if (visited.has(recipe.id)) continue;
    const stack: { revisionId: string; exiting: boolean }[] = [{ revisionId: recipe.id, exiting: false }];
    while (stack.length > 0) {
      const current = stack.pop();
      if (!current) continue;
      if (current.exiting) {
        visiting.delete(current.revisionId);
        visited.add(current.revisionId);
        continue;
      }
      if (visiting.has(current.revisionId)) {
        throw new Error("Backup contains a cyclic recipe dependency graph.");
      }
      if (visited.has(current.revisionId)) continue;
      visiting.add(current.revisionId);
      stack.push({ revisionId: current.revisionId, exiting: true });
      const node = recipeById.get(current.revisionId);
      for (const line of node?.lines ?? []) {
        if (line.kind === "SUB_RECIPE") stack.push({ revisionId: line.recipeRevisionId, exiting: false });
      }
    }
  }

  return {
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    exportedAt: envelope.data.exportedAt,
    profile: envelope.data.profile,
    data: {
      ingredientRevisions: ingredients,
      recipeRevisions: recipes,
      crossContactRevisions: crossContacts,
      auditEvents: events,
      metadata
    }
  };
}

export async function createWorkspaceBackup(db: IDBDatabase, exportedAt = new Date().toISOString()): Promise<WorkspaceBackup> {
  const tx = db.transaction([
    STORE_NAMES.ingredients, STORE_NAMES.recipes, STORE_NAMES.crossContacts, STORE_NAMES.audit,
    STORE_NAMES.metadata, STORE_NAMES.auditChain
  ], "readonly");
  const completed = transactionResult(tx);
  const stores = [
    requestResult(tx.objectStore(STORE_NAMES.ingredients).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.recipes).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.crossContacts).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.audit).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.metadata).getAll()),
    requestResult(tx.objectStore(STORE_NAMES.auditChain).getAll())
  ] as const;
  const [ingredientRevisions, recipeRevisions, crossContactRevisions, auditEvents, metadata, auditChain] = await Promise.all(stores);
  await completed;
  const integrity = await verifyAuditChainSnapshot(
    auditEvents,
    auditChain,
    metadata.find(item => item.key === "auditChainHead") as { value?: { hash?: string; sequence?: number } } | undefined
  );
  if (!integrity.valid) {
    throw new Error(`Cannot export a workspace with an invalid audit chain: ${integrity.errors.join(" ")}`);
  }
  return parseBackup({
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    exportedAt,
    profile: {
      id: ENGLAND_PROFILE.id,
      jurisdiction: ENGLAND_PROFILE.jurisdiction,
      version: ENGLAND_PROFILE.version
    },
    data: { ingredientRevisions, recipeRevisions, crossContactRevisions, auditEvents, metadata: metadata.filter(item => item.key !== "auditChainHead") }
  });
}

export async function restoreWorkspaceBackup(db: IDBDatabase, input: unknown): Promise<BackupSummary> {
  const backup = parseBackup(input);
  // Finish cryptographic work before opening the destructive transaction.
  // Replacement data and its freshly signed chain then commit as one unit.
  const rebuiltChain = await buildAuditChainForRestore(
    backup.data.auditEvents as { id: string; occurredAt?: string }[]
  );
  const tx = createDurableWriteTransaction(db, [
    STORE_NAMES.ingredients, STORE_NAMES.recipes, STORE_NAMES.crossContacts, STORE_NAMES.audit,
    STORE_NAMES.metadata, STORE_NAMES.auditChain
  ]);
  const completed = transactionResult(tx);
  const records: [string, readonly unknown[]][] = [
    [STORE_NAMES.ingredients, backup.data.ingredientRevisions],
    [STORE_NAMES.recipes, backup.data.recipeRevisions],
    [STORE_NAMES.crossContacts, backup.data.crossContactRevisions],
    [STORE_NAMES.audit, backup.data.auditEvents],
    [STORE_NAMES.metadata, backup.data.metadata],
    [STORE_NAMES.auditChain, rebuiltChain.entries]
  ];
  for (const [name, values] of records) {
    const store = tx.objectStore(name);
    store.clear();
    for (const value of values) store.put(value);
  }
  if (rebuiltChain.head) {
    tx.objectStore(STORE_NAMES.metadata).put({
      key: "auditChainHead",
      value: rebuiltChain.head
    });
  }
  await completed;
  return {
    ingredientRevisions: backup.data.ingredientRevisions.length,
    recipeRevisions: backup.data.recipeRevisions.length,
    crossContactRevisions: backup.data.crossContactRevisions.length,
    auditEvents: backup.data.auditEvents.length,
    metadataRecords: backup.data.metadata.length,
    exportedAt: backup.exportedAt
  };
}

