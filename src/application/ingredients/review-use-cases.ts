import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import {
  rejectIngredientRevision,
  verifyIngredientRevision,
  type ReviewActor,
  type ReviewResult
} from "../../domain/workflow/review-workflow";
import { ApplicationError, executeApplication } from "../errors";
import type { IngredientRepositoryPort } from "../ports";

export interface IngredientReviewDependencies {
  ingredients: IngredientRepositoryPort;
}

async function loadIngredient(
  repository: IngredientRepositoryPort,
  revisionId: string
): Promise<IngredientRevision> {
  const revision = await repository.getByRevisionId(revisionId);
  if (!revision) {
    throw new ApplicationError("Ingredient revision was not found.", "INGREDIENT_REVISION_NOT_FOUND", { revisionId });
  }
  return revision;
}

export function verifyIngredient(input: {
  revisionId: string;
  actor: ReviewActor;
  eventId: string;
}, dependencies: IngredientReviewDependencies): Promise<ReviewResult<IngredientRevision>> {
  return executeApplication(async () => {
    const revision = await loadIngredient(dependencies.ingredients, input.revisionId);
    const result = verifyIngredientRevision(revision, input.actor, input.eventId);
    await dependencies.ingredients.persistReview(result, revision.status);
    return result;
  });
}

export function rejectIngredient(input: {
  revisionId: string;
  actor: ReviewActor;
  eventId: string;
  reason: string;
}, dependencies: IngredientReviewDependencies): Promise<ReviewResult<IngredientRevision>> {
  return executeApplication(async () => {
    const revision = await loadIngredient(dependencies.ingredients, input.revisionId);
    const result = rejectIngredientRevision(revision, input.actor, input.eventId, input.reason);
    await dependencies.ingredients.persistReview(result, revision.status);
    return result;
  });
}
