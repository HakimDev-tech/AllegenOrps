import type { RecipeRevision } from "../../domain/recipes/recipe";
import type { ApprovalContext } from "../../domain/recipes/approval";
import {
  approveRecipeRevision,
  rejectRecipeRevision,
  submitRecipeForReview,
  type RecipeSubmissionContext,
  type ReviewActor,
  type ReviewResult
} from "../../domain/workflow/review-workflow";
import { ApplicationError, executeApplication } from "../errors";
import type { RecipeRepositoryPort } from "../ports";

export interface RecipeReviewDependencies {
  recipes: RecipeRepositoryPort;
}

async function loadRecipe(repository: RecipeRepositoryPort, revisionId: string): Promise<RecipeRevision> {
  const revision = await repository.getByRevisionId(revisionId);
  if (!revision) {
    throw new ApplicationError("Recipe revision was not found.", "RECIPE_REVISION_NOT_FOUND", { revisionId });
  }
  return revision;
}

export function submitRecipe(input: {
  revisionId: string;
  actor: ReviewActor;
  eventId: string;
  context: RecipeSubmissionContext;
}, dependencies: RecipeReviewDependencies): Promise<ReviewResult<RecipeRevision>> {
  return executeApplication(async () => {
    const revision = await loadRecipe(dependencies.recipes, input.revisionId);
    const result = submitRecipeForReview(revision, input.actor, input.eventId, input.context);
    await dependencies.recipes.persistReview(result, revision.status);
    return result;
  });
}

export function approveRecipe(input: {
  revisionId: string;
  actor: ReviewActor;
  eventId: string;
  context: ApprovalContext;
}, dependencies: RecipeReviewDependencies): Promise<ReviewResult<RecipeRevision>> {
  return executeApplication(async () => {
    const revision = await loadRecipe(dependencies.recipes, input.revisionId);
    const result = approveRecipeRevision(revision, input.actor, input.eventId, input.context);
    await dependencies.recipes.persistReview(result, revision.status);
    return result;
  });
}

export function rejectRecipe(input: {
  revisionId: string;
  actor: ReviewActor;
  eventId: string;
  reason: string;
}, dependencies: RecipeReviewDependencies): Promise<ReviewResult<RecipeRevision>> {
  return executeApplication(async () => {
    const revision = await loadRecipe(dependencies.recipes, input.revisionId);
    const result = rejectRecipeRevision(revision, input.actor, input.eventId, input.reason);
    await dependencies.recipes.persistReview(result, revision.status);
    return result;
  });
}
