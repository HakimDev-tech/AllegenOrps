import { recipeRevisionSchema } from "../../domain/recipes/recipe.schema";
import type { RecipeRevision, RecipeLine } from "../../domain/recipes/recipe";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import { aggregateRecipeAllergens, RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import { ApplicationError, executeApplication } from "../errors";
import type { IngredientRepositoryPort, RecipeRepositoryPort } from "../ports";
import type { AuditEvent } from "../audit-events";

export interface RecipeCreationDependencies {
  ingredients: IngredientRepositoryPort;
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
    const [ingredientRows, recipeRows] = await Promise.all([
      dependencies.ingredients.listAll(),
      dependencies.recipes.listAll()
    ]);
    const latestIngredients = new Map<string, IngredientRevision>();
    for (const item of ingredientRows) {
      const current = latestIngredients.get(item.ingredientId);
      if (!current || item.version > current.version) latestIngredients.set(item.ingredientId, item);
    }
    const latestRecipes = new Map<string, RecipeRevision>();
    for (const item of recipeRows) {
      const current = latestRecipes.get(item.recipeId);
      if (!current || item.version > current.version) latestRecipes.set(item.recipeId, item);
    }
    for (const line of parsed.data.lines) {
      if (line.kind === "INGREDIENT") {
        const ingredient = ingredientRows.find(item => item.id === line.ingredientRevisionId);
        if (!ingredient || latestIngredients.get(ingredient.ingredientId)?.id !== ingredient.id || ingredient.status === "ARCHIVED" || ingredient.status === "REJECTED") {
          throw new ApplicationError("Every component must reference an existing latest ingredient revision.", "STALE_OR_MISSING_INGREDIENT_REVISION", { revisionId: line.ingredientRevisionId });
        }
      } else {
        const subRecipe = recipeRows.find(item => item.id === line.recipeRevisionId);
        if (!subRecipe || latestRecipes.get(subRecipe.recipeId)?.id !== subRecipe.id || subRecipe.status !== "APPROVED") {
          throw new ApplicationError("Every sub-recipe must reference an existing, latest APPROVED recipe revision.", "INVALID_SUB_RECIPE_REVISION", { revisionId: line.recipeRevisionId });
        }
      }
    }
    const event: AuditEvent = {
      id: input.eventId, type: "RECIPE_CREATED", revisionId: parsed.data.id,
      reviewerId: input.actorId, occurredAt: parsed.data.createdAt
    };
    await dependencies.recipes.createWithAudit(parsed.data, event);
    return parsed.data;
  });
}

function subRecipeDependsOnAggregate(
  revisionId: string,
  aggregateId: string,
  revisions: readonly RecipeRevision[],
  active = new Set<string>(),
  visited = new Set<string>()
): boolean {
  if (active.has(revisionId)) return true;
  if (visited.has(revisionId)) return false;
  const revision = revisions.find(item => item.id === revisionId);
  if (!revision || revision.recipeId === aggregateId) return true;
  active.add(revisionId);
  for (const line of revision.lines) {
    if (line.kind === "SUB_RECIPE" &&
        subRecipeDependsOnAggregate(line.recipeRevisionId, aggregateId, revisions, active, visited)) {
      return true;
    }
  }
  active.delete(revisionId);
  visited.add(revisionId);
  return false;
}

export interface ReviseRecipeDependencies {
  ingredients: IngredientRepositoryPort;
  recipes: RecipeRepositoryPort;
}

/**
 * Creates a new editable DRAFT snapshot from the latest recipe revision.
 * The source remains immutable; every component must reference a current,
 * selectable ingredient revision or an approved current sub-recipe.
 */
export function reviseRecipeRevision(
  input: {
    sourceRevisionId: string;
    newRevisionId: string;
    name: string;
    lines: readonly RecipeLine[];
    actorId: string;
    eventId: string;
    createdAt: string;
  },
  dependencies: ReviseRecipeDependencies
): Promise<RecipeRevision> {
  return executeApplication(async () => {
    const source = await dependencies.recipes.getByRevisionId(input.sourceRevisionId);
    if (!source) throw new ApplicationError("Recipe revision was not found.", "RECIPE_REVISION_NOT_FOUND", { revisionId: input.sourceRevisionId });
    if (source.status === "REVIEW_REQUIRED" || source.status === "SUPERSEDED") {
      throw new ApplicationError("A recipe awaiting review or already superseded cannot be revised from this revision.", "RECIPE_NOT_REVISABLE", { status: source.status });
    }
    const [ingredientRows, recipeRows] = await Promise.all([
      dependencies.ingredients.listAll(),
      dependencies.recipes.listAll()
    ]);
    const latestIngredients = new Map<string, IngredientRevision>();
    for (const item of ingredientRows) {
      const current = latestIngredients.get(item.ingredientId);
      if (!current || item.version > current.version) latestIngredients.set(item.ingredientId, item);
    }
    const latestRecipes = new Map<string, RecipeRevision>();
    for (const item of recipeRows) {
      const current = latestRecipes.get(item.recipeId);
      if (!current || item.version > current.version) latestRecipes.set(item.recipeId, item);
    }
    for (const line of input.lines) {
      if (line.kind === "INGREDIENT") {
        const ingredient = ingredientRows.find(item => item.id === line.ingredientRevisionId);
        if (!ingredient || latestIngredients.get(ingredient.ingredientId)?.id !== ingredient.id ||
            ingredient.status === "ARCHIVED" || ingredient.status === "REJECTED") {
          throw new ApplicationError("Every component must reference an existing latest ingredient revision.", "STALE_OR_MISSING_INGREDIENT_REVISION", { revisionId: line.ingredientRevisionId });
        }
      } else {
        const subRecipe = recipeRows.find(item => item.id === line.recipeRevisionId);
        if (!subRecipe || subRecipeDependsOnAggregate(subRecipe.id, source.recipeId, recipeRows) ||
            latestRecipes.get(subRecipe.recipeId)?.id !== subRecipe.id || subRecipe.status !== "APPROVED") {
          throw new ApplicationError("Every sub-recipe must reference a different, existing, latest APPROVED recipe revision.", "INVALID_SUB_RECIPE_REVISION", { revisionId: line.recipeRevisionId });
        }
      }
    }
    const nextVersion = Math.max(...recipeRows.filter(item => item.recipeId === source.recipeId).map(item => item.version), source.version) + 1;
    const candidate: RecipeRevision = {
      id: input.newRevisionId,
      recipeId: source.recipeId,
      version: nextVersion,
      name: input.name,
      lines: input.lines,
      status: "DRAFT",
      calculatedAssertions: [],
      calculationVersion: RECIPE_CALCULATION_VERSION,
      createdAt: input.createdAt
    };
    const parsed = recipeRevisionSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new ApplicationError("The proposed recipe revision is invalid.", "INVALID_RECIPE_REVISION", {
        issues: parsed.error.issues.map(issue => ({ path: issue.path, message: issue.message }))
      });
    }
    const event: AuditEvent = {
      id: input.eventId,
      type: "RECIPE_REVISED",
      revisionId: parsed.data.id,
      reviewerId: input.actorId,
      occurredAt: input.createdAt
    };
    await dependencies.recipes.createSuccessorWithAudit(parsed.data, event, {
      sourceRevisionId: source.id,
      expectedVersion: source.version,
      expectedStatus: source.status
    });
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
