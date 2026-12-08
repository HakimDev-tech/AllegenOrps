import type { IngredientRevision } from "../domain/ingredients/ingredient";
import type { RecipeRevision } from "../domain/recipes/recipe";
import type { ReviewResult } from "../domain/workflow/review-workflow";
import type { AuditEvent } from "./audit-events";

export type RecipeGraphPrecondition = Pick<
  RecipeRevision,
  "id" | "recipeId" | "version" | "status" | "lines"
>;

export interface IngredientChangeSet {
  previousRevisionId: string;
  expectedVersion: number;
  expectedStatus: IngredientRevision["status"];
  nextIngredient: IngredientRevision;
  /** Exact recipe graph used to build the impact plan, including unaffected revisions. */
  expectedRecipeGraph: readonly RecipeGraphPrecondition[];
  expectedRecipes: readonly Pick<RecipeRevision, "id" | "recipeId" | "version" | "status">[];
  recipeRevisions: readonly RecipeRevision[];
  event: AuditEvent;
}

export interface RecipeSuccessorPrecondition {
  sourceRevisionId: string;
  expectedVersion: number;
  expectedStatus: RecipeRevision["status"];
}

export interface IngredientRepositoryPort {
  getByRevisionId(id: string): Promise<IngredientRevision | undefined>;
  listByIngredientId(ingredientId: string): Promise<IngredientRevision[]>;
  listAll(): Promise<IngredientRevision[]>;
  createWithAudit(revision: IngredientRevision, event: AuditEvent): Promise<void>;
  persistChangeImpact(change: IngredientChangeSet): Promise<void>;
  persistReview(result: ReviewResult<IngredientRevision>, expectedStatus: string): Promise<void>;
}

export interface RecipeRepositoryPort {
  getByRevisionId(id: string): Promise<RecipeRevision | undefined>;
  listByRecipeId(recipeId: string): Promise<RecipeRevision[]>;
  listAll(): Promise<RecipeRevision[]>;
  createWithAudit(revision: RecipeRevision, event: AuditEvent): Promise<void>;
  createSuccessorWithAudit(revision: RecipeRevision, event: AuditEvent, expectedSource: RecipeSuccessorPrecondition): Promise<void>;
  persistReview(result: ReviewResult<RecipeRevision>, expectedStatus: string, expectedVersion: number): Promise<void>;
}

export interface AuditRepositoryPort {
  listByRevisionId(revisionId: string): Promise<AuditEvent[]>;
  listByReviewerId(reviewerId: string): Promise<AuditEvent[]>;
}
