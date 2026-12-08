import type { IngredientRevision } from "../domain/ingredients/ingredient";
import type { RecipeRevision } from "../domain/recipes/recipe";
import type { ReviewEvent, ReviewResult } from "../domain/workflow/review-workflow";

export interface IngredientRepositoryPort {
  getByRevisionId(id: string): Promise<IngredientRevision | undefined>;
  listByIngredientId(ingredientId: string): Promise<IngredientRevision[]>;
  persistReview(result: ReviewResult<IngredientRevision>, expectedStatus: string): Promise<void>;
}

export interface RecipeRepositoryPort {
  getByRevisionId(id: string): Promise<RecipeRevision | undefined>;
  listByRecipeId(recipeId: string): Promise<RecipeRevision[]>;
  persistReview(result: ReviewResult<RecipeRevision>, expectedStatus: string): Promise<void>;
}

export interface AuditRepositoryPort {
  listByRevisionId(revisionId: string): Promise<ReviewEvent[]>;
  listByReviewerId(reviewerId: string): Promise<ReviewEvent[]>;
}
