import { z } from "zod";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import { ingredientRevisionSchema } from "../../domain/ingredients/ingredient.schema";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { recipeRevisionSchema } from "../../domain/recipes/recipe.schema";
import type { ReviewEvent, ReviewResult } from "../../domain/workflow/review-workflow";
import {
  requestResult,
  STORE_NAMES,
  transactionResult,
  type StoreName
} from "./database";

const auditEventSchema = z.object({
  id: z.uuid(),
  type: z.enum([
    "INGREDIENT_VERIFIED",
    "INGREDIENT_REJECTED",
    "RECIPE_SUBMITTED",
    "RECIPE_APPROVED",
    "RECIPE_REJECTED"
  ]),
  revisionId: z.uuid(),
  reviewerId: z.string().trim().min(1),
  occurredAt: z.iso.datetime({ offset: true }),
  reason: z.string().max(2000).optional()
}).strict().superRefine((event, ctx) => {
  if (event.id === event.revisionId) {
    ctx.addIssue({ code: "custom", message: "Audit event ID must differ from its revision ID.", path: ["id"] });
  }
  if ((event.type === "INGREDIENT_REJECTED" || event.type === "RECIPE_REJECTED") && !event.reason?.trim()) {
    ctx.addIssue({ code: "custom", message: "Rejected review events require a reason.", path: ["reason"] });
  }
});

export type AuditEvent = ReviewEvent;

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

async function readOne<T>(
  db: IDBDatabase,
  storeName: StoreName,
  id: string,
  schema: z.ZodType<T>,
  label: string
): Promise<T | undefined> {
  const tx = db.transaction(storeName, "readonly");
  const completed = transactionResult(tx);
  const [value] = await Promise.all([
    requestResult(tx.objectStore(storeName).get(id)),
    completed
  ]);
  return value === undefined ? undefined : validateRevision(schema, value, label);
}

async function readMany<T>(
  db: IDBDatabase,
  storeName: StoreName,
  indexName: string,
  key: IDBValidKey,
  schema: z.ZodType<T>,
  label: string
): Promise<T[]> {
  const tx = db.transaction(storeName, "readonly");
  const completed = transactionResult(tx);
  const [values] = await Promise.all([
    requestResult(tx.objectStore(storeName).index(indexName).getAll(key)),
    completed
  ]);
  return validateReadMany(schema, values, label);
}

async function persistReview<T>(
  db: IDBDatabase,
  storeName: StoreName,
  revision: T,
  revisionId: string,
  event: ReviewEvent,
  expectedStatus: string
): Promise<void> {
  const validEvent = validateAuditEvent(event, revisionId);
  const transaction = db.transaction([storeName, STORE_NAMES.audit], "readwrite");
  const completed = transactionResult(transaction);
  let missingRevision = false;
  let statusConflict = false;
  const revisionStore = transaction.objectStore(storeName);
  const lookup = revisionStore.get(revisionId);

  lookup.onsuccess = () => {
    if (!lookup.result) {
      missingRevision = true;
      transaction.abort();
      return;
    }
    if (lookup.result.status !== expectedStatus) {
      statusConflict = true;
      transaction.abort();
      return;
    }
    revisionStore.put(revision);
    transaction.objectStore(STORE_NAMES.audit).add(validEvent);
  };

  try {
    await completed;
  } catch (error) {
    if (missingRevision) {
      throw new Error("Cannot persist a review for a revision that has not been saved.");
    }
    if (statusConflict) {
      throw new Error("Review conflict: the revision status changed after it was read. Reload before retrying.");
    }
    throw error;
  }
}

export class IngredientRepository {
  constructor(private readonly db: IDBDatabase) {}

  getByRevisionId(id: string): Promise<IngredientRevision | undefined> {
    return readOne(this.db, STORE_NAMES.ingredients, id, ingredientRevisionSchema, "Ingredient revision");
  }

  listByIngredientId(ingredientId: string): Promise<IngredientRevision[]> {
    return readMany(this.db, STORE_NAMES.ingredients, "by-ingredient", ingredientId, ingredientRevisionSchema, "Ingredient revision");
  }

  async save(revision: IngredientRevision): Promise<void> {
    const valid = validateRevision(ingredientRevisionSchema, revision, "Ingredient revision");
    const tx = this.db.transaction(STORE_NAMES.ingredients, "readwrite");
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.ingredients).add(valid);
    await completed;
  }

  async persistReview(result: ReviewResult<IngredientRevision>, expectedStatus: string): Promise<void> {
    const valid = validateRevision(ingredientRevisionSchema, result.revision, "Ingredient revision");
    await persistReview(this.db, STORE_NAMES.ingredients, valid, valid.id, result.event, expectedStatus);
  }
}

export class RecipeRepository {
  constructor(private readonly db: IDBDatabase) {}

  getByRevisionId(id: string): Promise<RecipeRevision | undefined> {
    return readOne(this.db, STORE_NAMES.recipes, id, recipeRevisionSchema, "Recipe revision");
  }

  listByRecipeId(recipeId: string): Promise<RecipeRevision[]> {
    return readMany(this.db, STORE_NAMES.recipes, "by-recipe", recipeId, recipeRevisionSchema, "Recipe revision");
  }

  async save(revision: RecipeRevision): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, revision, "Recipe revision");
    const tx = this.db.transaction(STORE_NAMES.recipes, "readwrite");
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.recipes).add(valid);
    await completed;
  }

  async persistReview(result: ReviewResult<RecipeRevision>, expectedStatus: string): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, result.revision, "Recipe revision");
    await persistReview(this.db, STORE_NAMES.recipes, valid, valid.id, result.event, expectedStatus);
  }
}

export class AuditRepository {
  constructor(private readonly db: IDBDatabase) {}

  async listByRevisionId(revisionId: string): Promise<AuditEvent[]> {
    const tx = this.db.transaction(STORE_NAMES.audit, "readonly");
    const completed = transactionResult(tx);
    const [values] = await Promise.all([
      requestResult(tx.objectStore(STORE_NAMES.audit).index("by-revision").getAll(revisionId)),
      completed
    ]);
    return values.map(value => validateAuditEvent(value, revisionId));
  }

  async listByReviewerId(reviewerId: string): Promise<AuditEvent[]> {
    const tx = this.db.transaction(STORE_NAMES.audit, "readonly");
    const completed = transactionResult(tx);
    const [values] = await Promise.all([
      requestResult(tx.objectStore(STORE_NAMES.audit).index("by-reviewer").getAll(reviewerId)),
      completed
    ]);
    return values.map(value => validateAuditEvent(value));
  }

  async append(event: ReviewEvent): Promise<void> {
    const valid = validateAuditEvent(event, event.revisionId);
    const tx = this.db.transaction(STORE_NAMES.audit, "readwrite");
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.audit).add(valid);
    await completed;
  }
}
