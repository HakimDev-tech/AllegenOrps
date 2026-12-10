import { z } from "zod";
import { appendPreparedAuditEntry, prepareAuditEntry } from "./audit-integrity";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { CrossContactRevision } from "../../domain/cross-contact/cross-contact";
import { crossContactRevisionSchema } from "../../domain/cross-contact/cross-contact.schema";
import { ingredientRevisionSchema } from "../../domain/ingredients/ingredient.schema";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { recipeRevisionSchema } from "../../domain/recipes/recipe.schema";
import type { ReviewEvent, ReviewResult } from "../../domain/workflow/review-workflow";
import type { AuditEvent } from "../../application/audit-events";
import type { IngredientChangeSet, RecipeSuccessorPrecondition } from "../../application/ports";
import {
  createDurableWriteTransaction,
  requestResult,
  STORE_NAMES,
  transactionResult,
  type StoreName
} from "./database";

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
    ctx.addIssue({ code: "custom", message: "Rejected review events require a reason.", path: ["reason"] });
  }
  if (!rejected && event.reason !== undefined) {
    ctx.addIssue({ code: "custom", message: "Only rejected review events may contain a reason.", path: ["reason"] });
  }
});

export type { AuditEvent };

function validateRevision<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(`${label} failed persistence validation: ${result.error.issues.map(issue => issue.message).join("; ")}`);
  }
  return result.data;
}

function validateAuditEvent(event: unknown, expectedRevisionId?: string): AuditEvent {
  const parsed = auditEventSchema.safeParse(event);
  if (!parsed.success) {
    throw new Error(`Audit event failed persistence validation: ${parsed.error.issues.map(issue => issue.message).join("; ")}`);
  }
  if (expectedRevisionId && parsed.data.revisionId !== expectedRevisionId) {
    throw new Error("Audit event revisionId does not match the revision being persisted.");
  }
  return parsed.data as AuditEvent;
}

function validateReadMany<T>(schema: z.ZodType<T>, values: unknown[], label: string): T[] {
  return values.map((value, index) => validateRevision(schema, value, `${label} at index ${index}`));
}

async function readOne<T>(db: IDBDatabase, storeName: StoreName, id: string, schema: z.ZodType<T>, label: string): Promise<T | undefined> {
  const tx = db.transaction(storeName, "readonly");
  const completed = transactionResult(tx);
  const [value] = await Promise.all([requestResult(tx.objectStore(storeName).get(id)), completed]);
  return value === undefined ? undefined : validateRevision(schema, value, label);
}

async function readAll<T>(db: IDBDatabase, storeName: StoreName, schema: z.ZodType<T>, label: string): Promise<T[]> {
  const tx = db.transaction(storeName, "readonly");
  const completed = transactionResult(tx);
  const [values] = await Promise.all([requestResult(tx.objectStore(storeName).getAll()), completed]);
  return validateReadMany(schema, values, label);
}

async function readMany<T>(db: IDBDatabase, storeName: StoreName, indexName: string, key: IDBValidKey, schema: z.ZodType<T>, label: string): Promise<T[]> {
  const tx = db.transaction(storeName, "readonly");
  const completed = transactionResult(tx);
  const [values] = await Promise.all([requestResult(tx.objectStore(storeName).index(indexName).getAll(key)), completed]);
  return validateReadMany(schema, values, label);
}

async function createWithAudit<T>(db: IDBDatabase, storeName: StoreName, revision: T, revisionId: string, event: AuditEvent): Promise<void> {
  const validEvent = validateAuditEvent(event, revisionId);
  const preparedAudit = await prepareAuditEntry(db, validEvent);
  const tx = createDurableWriteTransaction(db, [storeName, STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata]);
  const completed = transactionResult(tx);
  tx.objectStore(storeName).add(revision);
  tx.objectStore(STORE_NAMES.audit).add(validEvent);
  appendPreparedAuditEntry(tx, preparedAudit);
  await completed;
}

async function persistReview<T>(
  db: IDBDatabase, storeName: StoreName, revision: T, revisionId: string,
  event: ReviewEvent, expectedStatus: string,
  expectedAggregate?: { indexName: string; aggregateId: string; expectedVersion: number }
): Promise<void> {
  const validEvent = validateAuditEvent(event, revisionId);
  const preparedAudit = await prepareAuditEntry(db, validEvent);
  const tx = createDurableWriteTransaction(db, [storeName, STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata]);
  const completed = transactionResult(tx);
  let missingRevision = false;
  let statusConflict = false;
  let aggregateConflict = false;
  const revisionStore = tx.objectStore(storeName);
  const write = (): void => {
    revisionStore.put(revision);
    tx.objectStore(STORE_NAMES.audit).add(validEvent);
    appendPreparedAuditEntry(tx, preparedAudit);
  };
  const lookup = revisionStore.get(revisionId);
  lookup.onsuccess = () => {
    if (!lookup.result) {
      missingRevision = true;
      tx.abort();
      return;
    }
    if (lookup.result.status !== expectedStatus) {
      statusConflict = true;
      tx.abort();
      return;
    }
    if (!expectedAggregate) {
      write();
      return;
    }
    const historyLookup = revisionStore.index(expectedAggregate.indexName).getAll(expectedAggregate.aggregateId);
    historyLookup.onsuccess = () => {
      const history = historyLookup.result as { version: number }[];
      const latestVersion = Math.max(...history.map(item => item.version));
      if (latestVersion !== expectedAggregate.expectedVersion) {
        aggregateConflict = true;
        tx.abort();
        return;
      }
      write();
    };
  };
  try {
    await completed;
  } catch (error) {
    if (missingRevision) throw new Error("Cannot persist a review for a revision that has not been saved.");
    if (statusConflict) throw new Error("Review conflict: the revision status changed after it was read. Reload before retrying.");
    if (aggregateConflict) throw new Error("Review conflict: this is no longer the latest revision of its record. Reload before retrying.");
    throw error;
  }
}

export class IngredientRepository {
  constructor(private readonly db: IDBDatabase) {}

  getByRevisionId(id: string): Promise<IngredientRevision | undefined> {
    return readOne(this.db, STORE_NAMES.ingredients, id, ingredientRevisionSchema, "Ingredient revision");
  }
  listByIngredientId(id: string): Promise<IngredientRevision[]> {
    return readMany(this.db, STORE_NAMES.ingredients, "by-ingredient", id, ingredientRevisionSchema, "Ingredient revision");
  }
  listAll(): Promise<IngredientRevision[]> {
    return readAll(this.db, STORE_NAMES.ingredients, ingredientRevisionSchema, "Ingredient revision");
  }
  async save(revision: IngredientRevision): Promise<void> {
    const valid = validateRevision(ingredientRevisionSchema, revision, "Ingredient revision");
    const tx = createDurableWriteTransaction(this.db, STORE_NAMES.ingredients);
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.ingredients).add(valid);
    await completed;
  }
  async createWithAudit(revision: IngredientRevision, event: AuditEvent): Promise<void> {
    const valid = validateRevision(ingredientRevisionSchema, revision, "Ingredient revision");
    if (event.type !== "INGREDIENT_CREATED") throw new Error("Initial ingredient persistence requires INGREDIENT_CREATED audit type.");
    await createWithAudit(this.db, STORE_NAMES.ingredients, valid, valid.id, event);
  }
  async persistChangeImpact(change: IngredientChangeSet): Promise<void> {
    const ingredient = validateRevision(ingredientRevisionSchema, change.nextIngredient, "Ingredient revision");
    const recipes = change.recipeRevisions.map(item => validateRevision(recipeRevisionSchema, item, "Recipe revision"));
    const event = validateAuditEvent(change.event, ingredient.id);
    const preparedAudit = await prepareAuditEntry(this.db, event);
    if (event.type !== "INGREDIENT_CHANGE_IMPACT_APPLIED") {
      throw new Error("Ingredient change-impact persistence requires its dedicated audit event type.");
    }
    if (change.expectedRecipes.length !== recipes.length ||
        new Set(change.expectedRecipes.map(item => item.id)).size !== change.expectedRecipes.length ||
        new Set(recipes.map(item => item.recipeId + ":" + item.version)).size !== recipes.length ||
        change.expectedRecipes.some((expected, index) =>
          recipes[index]?.recipeId !== expected.recipeId || recipes[index]?.version !== expected.version + 1
        )) {
      throw new Error("Change-impact preconditions and proposed revisions are inconsistent.");
    }
    const tx = createDurableWriteTransaction(this.db, [STORE_NAMES.ingredients, STORE_NAMES.recipes, STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata]);
    const completed = transactionResult(tx);
    let conflict = false;
    let pending = 2;
    let previousIngredient: IngredientRevision | undefined;
    let ingredientHistory: IngredientRevision[] | undefined;
    let currentRecipes: RecipeRevision[] | undefined;
    const abortOnConflict = (): void => {
      conflict = true;
      tx.abort();
    };
    const commitIfReady = (): void => {
      if (--pending !== 0) return;
      if (!previousIngredient ||
          previousIngredient.version !== change.expectedVersion ||
          previousIngredient.status !== change.expectedStatus ||
          ingredient.version !== previousIngredient.version + 1 ||
          ingredient.ingredientId !== previousIngredient.ingredientId ||
          !ingredientHistory ||
          Math.max(...ingredientHistory.map(item => item.version)) !== change.expectedVersion ||
          !currentRecipes) {
        abortOnConflict();
        return;
      }
      const expectedGraph = new Map(change.expectedRecipeGraph.map(item => [item.id, item] as const));
      if (expectedGraph.size !== change.expectedRecipeGraph.length ||
          expectedGraph.size !== currentRecipes.length ||
          currentRecipes.some(current => {
            const expected = expectedGraph.get(current.id);
            return !expected ||
              current.recipeId !== expected.recipeId ||
              current.version !== expected.version ||
              current.status !== expected.status ||
              JSON.stringify(current.lines) !== JSON.stringify(expected.lines);
          })) {
        abortOnConflict();
        return;
      }
      const currentById = new Map(currentRecipes.map(item => [item.id, item] as const));
      for (const expected of change.expectedRecipes) {
        const current = currentById.get(expected.id);
        const latestVersion = Math.max(...currentRecipes
          .filter(item => item.recipeId === expected.recipeId)
          .map(item => item.version));
        if (!current || current.recipeId !== expected.recipeId ||
            current.version !== expected.version || current.status !== expected.status ||
            latestVersion !== expected.version) {
          abortOnConflict();
          return;
        }
      }
      tx.objectStore(STORE_NAMES.ingredients).add(ingredient);
      const recipeStore = tx.objectStore(STORE_NAMES.recipes);
      for (const recipe of recipes) recipeStore.add(recipe);
      tx.objectStore(STORE_NAMES.audit).add(event);\n      appendPreparedAuditEntry(tx, preparedAudit);
    };
    const ingredientLookup = tx.objectStore(STORE_NAMES.ingredients).get(change.previousRevisionId);
    ingredientLookup.onsuccess = () => {
      previousIngredient = ingredientLookup.result as IngredientRevision | undefined;
      if (previousIngredient) {
        pending += 1;
        const historyLookup = tx.objectStore(STORE_NAMES.ingredients)
          .index("by-ingredient").getAll(previousIngredient.ingredientId);
        historyLookup.onsuccess = () => {
          ingredientHistory = historyLookup.result as IngredientRevision[];
          commitIfReady();
        };
      }
      commitIfReady();
    };
    const recipeLookup = tx.objectStore(STORE_NAMES.recipes).getAll();
    recipeLookup.onsuccess = () => {
      currentRecipes = recipeLookup.result as RecipeRevision[];
      commitIfReady();
    };
    try {
      await completed;
    } catch (error) {
      if (conflict) throw new Error("Ingredient change conflict: the source ingredient or an impacted recipe changed. Reload and rebuild the impact plan.");
      throw error;
    }
  }
  async persistReview(result: ReviewResult<IngredientRevision>, expectedStatus: string): Promise<void> {
    const valid = validateRevision(ingredientRevisionSchema, result.revision, "Ingredient revision");
    await persistReview(this.db, STORE_NAMES.ingredients, valid, valid.id, result.event, expectedStatus, {
      indexName: "by-ingredient", aggregateId: valid.ingredientId, expectedVersion: valid.version
    });
  }
}

export class RecipeRepository {
  constructor(private readonly db: IDBDatabase) {}

  getByRevisionId(id: string): Promise<RecipeRevision | undefined> {
    return readOne(this.db, STORE_NAMES.recipes, id, recipeRevisionSchema, "Recipe revision");
  }
  listByRecipeId(id: string): Promise<RecipeRevision[]> {
    return readMany(this.db, STORE_NAMES.recipes, "by-recipe", id, recipeRevisionSchema, "Recipe revision");
  }
  listAll(): Promise<RecipeRevision[]> {
    return readAll(this.db, STORE_NAMES.recipes, recipeRevisionSchema, "Recipe revision");
  }
  async save(revision: RecipeRevision): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, revision, "Recipe revision");
    const tx = createDurableWriteTransaction(this.db, STORE_NAMES.recipes);
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.recipes).add(valid);
    await completed;
  }
  async createWithAudit(revision: RecipeRevision, event: AuditEvent): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, revision, "Recipe revision");
    if (event.type !== "RECIPE_CREATED") throw new Error("Initial recipe persistence requires RECIPE_CREATED audit type.");
    await createWithAudit(this.db, STORE_NAMES.recipes, valid, valid.id, event);
  }
  async createSuccessorWithAudit(revision: RecipeRevision, event: AuditEvent, expectedSource: RecipeSuccessorPrecondition): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, revision, "Recipe revision");
    const validEvent = validateAuditEvent(event, valid.id);
    const preparedAudit = await prepareAuditEntry(this.db, validEvent);
    if (validEvent.type !== "RECIPE_RECALCULATED" && validEvent.type !== "RECIPE_REVISED") throw new Error("Recipe successor persistence requires a recipe successor audit type.");
    if (validEvent.type === "RECIPE_REVISED" && (valid.status !== "DRAFT" || valid.calculatedAssertions.length !== 0)) throw new Error("A manually revised recipe must start as an uncalculated DRAFT.");
    const tx = createDurableWriteTransaction(this.db, [STORE_NAMES.recipes, STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata]);
    const completed = transactionResult(tx);
    let conflict = false;
    const recipeStore = tx.objectStore(STORE_NAMES.recipes);
    const lookup = recipeStore.get(expectedSource.sourceRevisionId);
    lookup.onsuccess = () => {
      const source = lookup.result as RecipeRevision | undefined;
      if (!source || source.version !== expectedSource.expectedVersion ||
          source.status !== expectedSource.expectedStatus || source.recipeId !== valid.recipeId ||
          valid.version !== source.version + 1) {
        conflict = true;
        tx.abort();
        return;
      }
      const historyLookup = recipeStore.index("by-recipe").getAll(source.recipeId);
      historyLookup.onsuccess = () => {
        const history = historyLookup.result as RecipeRevision[];
        const latestVersion = Math.max(...history.map(item => item.version));
        if (latestVersion !== expectedSource.expectedVersion) {
          conflict = true;
          tx.abort();
          return;
        }
        recipeStore.add(valid);
        tx.objectStore(STORE_NAMES.audit).add(validEvent);\n        appendPreparedAuditEntry(tx, preparedAudit);\n        appendPreparedAuditEntry(tx, preparedAudit);
      };
    };
    try {
      await completed;
    } catch (error) {
      if (conflict) throw new Error("Recipe calculation conflict: the source revision changed. Reload and recalculate.");
      throw error;
    }
  }
  async persistReview(result: ReviewResult<RecipeRevision>, expectedStatus: string, expectedVersion: number): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, result.revision, "Recipe revision");
    await persistReview(this.db, STORE_NAMES.recipes, valid, valid.id, result.event, expectedStatus, {
      indexName: "by-recipe", aggregateId: valid.recipeId, expectedVersion
    });
  }
}


export class CrossContactRepository {
  constructor(private readonly db: IDBDatabase) {}

  getByRevisionId(id: string): Promise<CrossContactRevision | undefined> {
    return readOne(this.db, STORE_NAMES.crossContacts, id, crossContactRevisionSchema, "Cross-contact revision");
  }

  listByRecordId(id: string): Promise<CrossContactRevision[]> {
    return readMany(this.db, STORE_NAMES.crossContacts, "by-record", id, crossContactRevisionSchema, "Cross-contact revision");
  }

  listAll(): Promise<CrossContactRevision[]> {
    return readAll(this.db, STORE_NAMES.crossContacts, crossContactRevisionSchema, "Cross-contact revision");
  }

  async createWithAudit(revision: CrossContactRevision, event: AuditEvent): Promise<void> {
    const valid = validateRevision(crossContactRevisionSchema, revision, "Cross-contact revision");
    if (valid.version !== 1 || valid.status !== "DRAFT" ||
        event.type !== "CROSS_CONTACT_CREATED") {
      throw new Error("Initial cross-contact persistence requires a DRAFT version 1 and CROSS_CONTACT_CREATED event.");
    }
    await createWithAudit(this.db, STORE_NAMES.crossContacts, valid, valid.id, event);
  }

  async createSuccessorWithAudit(
    revision: CrossContactRevision,
    event: AuditEvent,
    expectedSource: { sourceRevisionId: string; expectedVersion: number; expectedStatus: CrossContactRevision["status"] }
  ): Promise<void> {
    const valid = validateRevision(crossContactRevisionSchema, revision, "Cross-contact revision");
    const validEvent = validateAuditEvent(event, valid.id);
    const preparedAudit = await prepareAuditEntry(this.db, validEvent);
    const expectedEventType = valid.status === "ACTIVE"
      ? "CROSS_CONTACT_ACTIVATED"
      : valid.status === "RETIRED"
        ? "CROSS_CONTACT_RETIRED"
        : "CROSS_CONTACT_REVISED";
    if (validEvent.type !== expectedEventType) {
      throw new Error("Cross-contact successor status and lifecycle audit event do not match.");
    }
    if (validEvent.type === "CROSS_CONTACT_REVISED" && (valid.reviewedAt !== undefined || valid.reviewerId !== undefined)) {
      throw new Error("A revised cross-contact record must be reviewed again before activation.");
    }
    if (validEvent.type === "CROSS_CONTACT_ACTIVATED" &&
        (valid.reviewerId !== validEvent.reviewerId || valid.reviewedAt !== validEvent.occurredAt)) {
      throw new Error("Cross-contact activation attribution must match its audit event.");
    }
    const tx = createDurableWriteTransaction(this.db, [STORE_NAMES.crossContacts, STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata]);
    const completed = transactionResult(tx);
    let conflict = false;
    const store = tx.objectStore(STORE_NAMES.crossContacts);
    const lookup = store.get(expectedSource.sourceRevisionId);
    lookup.onsuccess = () => {
      const source = lookup.result as CrossContactRevision | undefined;
      if (!source || source.version !== expectedSource.expectedVersion ||
          source.status !== expectedSource.expectedStatus || source.recordId !== valid.recordId ||
          valid.version !== source.version + 1) {
        conflict = true;
        tx.abort();
        return;
      }
      const historyLookup = store.index("by-record").getAll(source.recordId);
      historyLookup.onsuccess = () => {
        const history = historyLookup.result as CrossContactRevision[];
        const latestVersion = Math.max(...history.map(item => item.version));
        if (latestVersion !== expectedSource.expectedVersion) {
          conflict = true;
          tx.abort();
          return;
        }
        store.add(valid);
        tx.objectStore(STORE_NAMES.audit).add(validEvent);
        appendPreparedAuditEntry(tx, preparedAudit);
      };
    };
    try {
      await completed;
    } catch (error) {
      if (conflict) throw new Error("Cross-contact revision conflict: the source is no longer the latest revision. Reload before retrying.");
      throw error;
    }
  }
}

export class AuditRepository {
  constructor(private readonly db: IDBDatabase) {}
  async listByRevisionId(id: string): Promise<AuditEvent[]> {
    const tx = this.db.transaction(STORE_NAMES.audit, "readonly");
    const completed = transactionResult(tx);
    const [values] = await Promise.all([requestResult(tx.objectStore(STORE_NAMES.audit).index("by-revision").getAll(id)), completed]);
    return values.map(value => validateAuditEvent(value, id));
  }
  async listByReviewerId(id: string): Promise<AuditEvent[]> {
    const tx = this.db.transaction(STORE_NAMES.audit, "readonly");
    const completed = transactionResult(tx);
    const [values] = await Promise.all([requestResult(tx.objectStore(STORE_NAMES.audit).index("by-reviewer").getAll(id)), completed]);
    return values.map(value => validateAuditEvent(value));
  }
  async append(event: AuditEvent): Promise<void> {
    const valid = validateAuditEvent(event, event.revisionId);
    const preparedAudit = await prepareAuditEntry(this.db, valid);
    const tx = createDurableWriteTransaction(this.db, [STORE_NAMES.audit, STORE_NAMES.auditChain, STORE_NAMES.metadata]);
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.audit).add(valid);
    appendPreparedAuditEntry(tx, preparedAudit);
    await completed;
  }
}
