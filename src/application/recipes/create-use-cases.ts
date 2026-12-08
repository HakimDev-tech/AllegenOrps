import { recipeRevisionSchema } from "../../domain/recipes/recipe.schema";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { aggregateRecipeAllergens, RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import { ApplicationError, executeApplication } from "../errors";
import type { IngredientRepositoryPort, RecipeRepositoryPort } from "../ports";
import type { AuditEvent } from "../audit-events";

export interface RecipeCreationDependencies {
  recipes: RecipeRepositoryPort;
}

export function createRecipeRevision(
  input: { revision: RecipeRevision; actorId: string; eventId: string },
  dependencies: RecipeCreationDependencies
): Promise<RecipeRevision> {
  return executeApplication(async () => {
    const parsed = recipeRevisionSchema.safeParse(input.revision);
    if (!parsed.success || parsed.data.version !== 1 || parsed.data.status !== "DRAFT" || parsed.data.calculatedAssertions.length !== 0) {
      throw new ApplicationError("The first recipe revision must be a valid DRAFT version 1 without a calculation snapshot.", "INVALID_INITIAL_RECIPE_REVISION");
    }
    if ((await dependencies.recipes.listByRecipeId(parsed.data.recipeId)).length) {
      throw new ApplicationError("A recipe with this aggregate ID already exists.", "RECIPE_ALREADY_EXISTS", { recipeId: parsed.data.recipeId });
    }
    const event: AuditEvent = {
      id: input.eventId, type: "RECIPE_CREATED", revisionId: parsed.data.id,
      reviewerId: input.actorId, occurredAt: parsed.data.createdAt
    };
    await dependencies.recipes.createWithAudit(parsed.data, event);
    return parsed.data;
  });
}

export interface CalculateRecipeDependencies {
  ingredients: IngredientRepositoryPort;
  recipes: RecipeRepositoryPort;
}

export function calculateRecipeRevision(
  input: { revisionId: string; newRevisionId: string; actorId: string; eventId: string; calculatedAt: string },
  dependencies: CalculateRecipeDependencies
): Promise<{ revision: RecipeRevision; unresolvedDependencyIds: readonly string[] }> {
  return executeApplication(async () => {
    const source = await dependencies.recipes.getByRevisionId(input.revisionId);
    if (!source) throw new ApplicationError("Recipe revision was not found.", "RECIPE_REVISION_NOT_FOUND", { revisionId: input.revisionId });
    if (source.status !== "DRAFT") {
      throw new ApplicationError("Only a DRAFT recipe can be recalculated into a new revision.", "RECIPE_NOT_RECALCULABLE", { status: source.status });
    }
    const [ingredients, recipes] = await Promise.all([
      dependencies.ingredients.listAll(),
      dependencies.recipes.listAll()
    ]);
    const graph = {
      ingredients: new Map(ingredients.map(item => [item.id, item] as const)),
      recipes: new Map(recipes.map(item => [item.id, item] as const))
    };
    const aggregation = aggregateRecipeAllergens(source.id, graph);
    const nextVersion = Math.max(...recipes.filter(item => item.recipeId === source.recipeId).map(item => item.version), source.version) + 1;
    const revision: RecipeRevision = {
      ...source,
      id: input.newRevisionId,
      version: nextVersion,
      status: "DRAFT",
      calculatedAssertions: aggregation.assertions,
      calculationVersion: RECIPE_CALCULATION_VERSION,
      createdAt: input.calculatedAt
    };
    const parsed = recipeRevisionSchema.safeParse(revision);
    if (!parsed.success) {
      throw new ApplicationError("The calculated recipe revision failed validation.", "INVALID_CALCULATED_RECIPE_REVISION", {
        issues: parsed.error.issues.map(issue => ({ path: issue.path, message: issue.message }))
      });
    }
    const event: AuditEvent = {
      id: input.eventId, type: "RECIPE_RECALCULATED", revisionId: parsed.data.id,
      reviewerId: input.actorId, occurredAt: input.calculatedAt
    };
    await dependencies.recipes.createSuccessorWithAudit(parsed.data, event, {
      sourceRevisionId: source.id, expectedVersion: source.version, expectedStatus: source.status
    });
    return { revision: parsed.data, unresolvedDependencyIds: aggregation.unresolvedDependencyIds };
  });
}
