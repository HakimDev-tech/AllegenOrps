import type { RecipeRevision } from "../../domain/recipes/recipe";
import { aggregateRecipeAllergens, RECIPE_CALCULATION_VERSION, type RecipeGraph } from "../../domain/recipes/aggregate-allergens";
import { approveRecipeRevision, rejectRecipeRevision, submitRecipeForReview, type ReviewActor, type ReviewResult } from "../../domain/workflow/review-workflow";
import { ApplicationError, executeApplication } from "../errors";
import type { IngredientRepositoryPort, RecipeRepositoryPort } from "../ports";

export interface RecipeReviewDependencies {
  ingredients: IngredientRepositoryPort;
  recipes: RecipeRepositoryPort;
}

async function loadRecipe(repository: RecipeRepositoryPort, revisionId: string): Promise<RecipeRevision> {
  const revision = await repository.getByRevisionId(revisionId);
  if (!revision) throw new ApplicationError("Recipe revision was not found.", "RECIPE_REVISION_NOT_FOUND", { revisionId });
  return revision;
}

async function loadGraph(dependencies: RecipeReviewDependencies): Promise<RecipeGraph> {
  const [ingredients, recipes] = await Promise.all([
    dependencies.ingredients.listAll(),
    dependencies.recipes.listAll()
  ]);
  return {
    ingredients: new Map(ingredients.map(item => [item.id, item] as const)),
    recipes: new Map(recipes.map(item => [item.id, item] as const))
  };
}

function assertLatestRecipeRevision(revision: RecipeRevision, graph: RecipeGraph): void {
  const history = [...graph.recipes.values()].filter(item => item.recipeId === revision.recipeId);
  const latestVersion = Math.max(...history.map(item => item.version));
  if (!graph.recipes.has(revision.id) || latestVersion !== revision.version) {
    throw new ApplicationError("Only the latest recipe revision can enter or complete review.", "STALE_RECIPE_REVISION", {
      revisionId: revision.id, latestVersion
    });
  }
}

function assertCalculationSnapshotIsCurrent(revision: RecipeRevision, graph: RecipeGraph) {
  if (revision.calculationVersion !== RECIPE_CALCULATION_VERSION) {
    throw new ApplicationError("Recipe calculation uses an outdated engine version and must be refreshed.", "STALE_CALCULATION");
  }
  const aggregation = aggregateRecipeAllergens(revision.id, graph);
  const normalize = (assertions: readonly { allergenId: string; state: string; sourceRevisionIds?: readonly string[] }[]) =>
    assertions.map(item => ({
      allergenId: item.allergenId,
      state: item.state,
      sourceRevisionIds: [...(item.sourceRevisionIds ?? [])].sort()
    })).sort((a, b) => a.allergenId.localeCompare(b.allergenId));
  if (JSON.stringify(normalize(revision.calculatedAssertions)) !== JSON.stringify(normalize(aggregation.assertions))) {
    throw new ApplicationError("Stored allergen results do not match the exact current dependency graph. Recalculate before review.", "STALE_CALCULATION_SNAPSHOT");
  }
  return aggregation;
}

export function submitRecipe(
  input: { revisionId: string; actor: ReviewActor; eventId: string },
  dependencies: RecipeReviewDependencies
): Promise<ReviewResult<RecipeRevision>> {
  return executeApplication(async () => {
    const revision = await loadRecipe(dependencies.recipes, input.revisionId);
    const graph = await loadGraph(dependencies);
    assertLatestRecipeRevision(revision, graph);
    const aggregation = assertCalculationSnapshotIsCurrent(revision, graph);
    const result = submitRecipeForReview(revision, input.actor, input.eventId, {
      calculationVersion: RECIPE_CALCULATION_VERSION,
      unresolvedDependencyIds: aggregation.unresolvedDependencyIds
    });
    await dependencies.recipes.persistReview(result, revision.status, revision.version);
    return result;
  });
}

export function approveRecipe(
  input: { revisionId: string; actor: ReviewActor; eventId: string },
  dependencies: RecipeReviewDependencies
): Promise<ReviewResult<RecipeRevision>> {
  return executeApplication(async () => {
    const revision = await loadRecipe(dependencies.recipes, input.revisionId);
    const graph = await loadGraph(dependencies);
    assertLatestRecipeRevision(revision, graph);
    const aggregation = assertCalculationSnapshotIsCurrent(revision, graph);
    const result = approveRecipeRevision(revision, input.actor, input.eventId, {
      ingredients: graph.ingredients,
      recipes: graph.recipes,
      unresolvedDependencyIds: aggregation.unresolvedDependencyIds,
      calculationVersion: RECIPE_CALCULATION_VERSION
    });
    await dependencies.recipes.persistReview(result, revision.status, revision.version);
    return result;
  });
}

export function rejectRecipe(
  input: { revisionId: string; actor: ReviewActor; eventId: string; reason: string },
  dependencies: RecipeReviewDependencies
): Promise<ReviewResult<RecipeRevision>> {
  return executeApplication(async () => {
    const revision = await loadRecipe(dependencies.recipes, input.revisionId);
    const graph = await loadGraph(dependencies);
    assertLatestRecipeRevision(revision, graph);
    const result = rejectRecipeRevision(revision, input.actor, input.eventId, input.reason);
    await dependencies.recipes.persistReview(result, revision.status, revision.version);
    return result;
  });
}
