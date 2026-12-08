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

function validateAuditEvent(event: ReviewEvent, expectedRevisionId: string): AuditEvent {
  const parsed = auditEventSchema.safeParse(event);
  if (!parsed.success) {
    throw new Error(`Audit event failed persistence validation: ${parsed.error.issues.map(issue => issue.message).join("; ")}`);
  }
  if (event.revisionId !== expectedRevisionId) {
    throw new Error("Audit event revisionId does not match the revision being persisted.");
  }
  return event;
}

async function persistReview<T>(
  db: IDBDatabase,
  storeName: StoreName,
  revision: T,
  revisionId: string,
  event: ReviewEvent
): Promise<void> {
  const validEvent = validateAuditEvent(event, revisionId);
  const transaction = db.transaction([storeName, STORE_NAMES.audit], "readwrite");
  const completed = transactionResult(transaction);
  let missingRevision = false;
  const revisionStore = transaction.objectStore(storeName);
  const lookup = revisionStore.get(revisionId);
  lookup.onsuccess = () => {
    if (!lookup.result) {
      missingRevision = true;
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
    throw error;
  }
}

export class IngredientRepository {
  constructor(private readonly db: IDBDatabase) {}

  async getByRevisionId(id: string): Promise<IngredientRevision | undefined> {
    const tx = this.db.transaction(STORE_NAMES.ingredients, "readonly");
    const completed = transactionResult(tx);
    const result = await requestResult(tx.objectStore(STORE_NAMES.ingredients).get(id));
    await completed;
    return result as IngredientRevision | undefined;
  }

  async listByIngredientId(ingredientId: string): Promise<IngredientRevision[]> {
    const tx = this.db.transaction(STORE_NAMES.ingredients, "readonly");
    const completed = transactionResult(tx);
    const result = await requestResult(tx.objectStore(STORE_NAMES.ingredients).index("by-ingredient").getAll(ingredientId));
    await completed;
    return result as IngredientRevision[];
  }

  async save(revision: IngredientRevision): Promise<void> {
    const valid = validateRevision(ingredientRevisionSchema, revision, "Ingredient revision");
    const tx = this.db.transaction(STORE_NAMES.ingredients, "readwrite");
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.ingredients).add(valid);
    await completed;
  }

  async persistReview(result: ReviewResult<IngredientRevision>): Promise<void> {
    const valid = validateRevision(ingredientRevisionSchema, result.revision, "Ingredient revision");
    await persistReview(this.db, STORE_NAMES.ingredients, valid, valid.id, result.event);
  }
}

export class RecipeRepository {
  constructor(private readonly db: IDBDatabase) {}

  async getByRevisionId(id: string): Promise<RecipeRevision | undefined> {
    const tx = this.db.transaction(STORE_NAMES.recipes, "readonly");
    const completed = transactionResult(tx);
    const result = await requestResult(tx.objectStore(STORE_NAMES.recipes).get(id));
    await completed;
    return result as RecipeRevision | undefined;
  }

  async listByRecipeId(recipeId: string): Promise<RecipeRevision[]> {
    const tx = this.db.transaction(STORE_NAMES.recipes, "readonly");
    const completed = transactionResult(tx);
    const result = await requestResult(tx.objectStore(STORE_NAMES.recipes).index("by-recipe").getAll(recipeId));
    await completed;
    return result as RecipeRevision[];
  }

  async save(revision: RecipeRevision): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, revision, "Recipe revision");
    const tx = this.db.transaction(STORE_NAMES.recipes, "readwrite");
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.recipes).add(valid);
    await completed;
  }

  async persistReview(result: ReviewResult<RecipeRevision>): Promise<void> {
    const valid = validateRevision(recipeRevisionSchema, result.revision, "Recipe revision");
    await persistReview(this.db, STORE_NAMES.recipes, valid, valid.id, result.event);
  }
}

export class AuditRepository {
  constructor(private readonly db: IDBDatabase) {}

  async listByRevisionId(revisionId: string): Promise<AuditEvent[]> {
    const tx = this.db.transaction(STORE_NAMES.audit, "readonly");
    const completed = transactionResult(tx);
    const result = await requestResult(tx.objectStore(STORE_NAMES.audit).index("by-revision").getAll(revisionId));
    await completed;
    return result as AuditEvent[];
  }

  async append(event: ReviewEvent): Promise<void> {
    const valid = validateAuditEvent(event, event.revisionId);
    const tx = this.db.transaction(STORE_NAMES.audit, "readwrite");
    const completed = transactionResult(tx);
    tx.objectStore(STORE_NAMES.audit).add(valid);
    await completed;
  }
}
