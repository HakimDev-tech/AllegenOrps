import { ingredientRevisionSchema } from "../../domain/ingredients/ingredient.schema";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import { createNextIngredientRevision, type IngredientRevisionDraft } from "../../domain/ingredients/create-revision";
import { planIngredientChangeImpact } from "../../domain/recipes/change-impact";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { ApplicationError, executeApplication } from "../errors";
import type { IngredientRepositoryPort, RecipeRepositoryPort } from "../ports";
import type { AuditEvent } from "../audit-events";

export interface IngredientCreationDependencies {
  ingredients: IngredientRepositoryPort;
}

export function createIngredientRevision(
  input: { revision: IngredientRevision; actorId: string; eventId: string },
  dependencies: IngredientCreationDependencies
): Promise<IngredientRevision> {
  return executeApplication(async () => {
    const parsed = ingredientRevisionSchema.safeParse(input.revision);
    if (!parsed.success || parsed.data.version !== 1 || parsed.data.status !== "UNVERIFIED") {
      throw new ApplicationError("The first ingredient revision must be a valid UNVERIFIED version 1.", "INVALID_INITIAL_INGREDIENT_REVISION");
    }
    if ((await dependencies.ingredients.listByIngredientId(parsed.data.ingredientId)).length) {
      throw new ApplicationError("An ingredient with this aggregate ID already exists.", "INGREDIENT_ALREADY_EXISTS", { ingredientId: parsed.data.ingredientId });
    }
    const event: AuditEvent = {
      id: input.eventId, type: "INGREDIENT_CREATED", revisionId: parsed.data.id,
      reviewerId: input.actorId, occurredAt: parsed.data.createdAt
    };
    await dependencies.ingredients.createWithAudit(parsed.data, event);
    return parsed.data;
  });
}

export interface ReviseIngredientDependencies {
  ingredients: IngredientRepositoryPort;
  recipes: RecipeRepositoryPort;
}

function currentRecipeRoots(revisions: readonly RecipeRevision[]): RecipeRevision[] {
  const latest = new Map<string, RecipeRevision>();
  for (const revision of revisions) {
    const current = latest.get(revision.recipeId);
    if (!current || revision.version > current.version) latest.set(revision.recipeId, revision);
  }
  return [...latest.values()].filter(revision => revision.status !== "SUPERSEDED");
}

export function reviseIngredientAndPropagate(
  input: {
    previousRevisionId: string;
    draft: IngredientRevisionDraft;
    actorId: string;
    eventId: string;
    createdAt: string;
    newRecipeRevisionIds: ReadonlyMap<string, string>;
  },
  dependencies: ReviseIngredientDependencies
): Promise<{ ingredient: IngredientRevision; impactedRecipes: readonly RecipeRevision[] }> {
  return executeApplication(async () => {
    const previous = await dependencies.ingredients.getByRevisionId(input.previousRevisionId);
    if (!previous) throw new ApplicationError("Ingredient revision was not found.", "INGREDIENT_REVISION_NOT_FOUND", { revisionId: input.previousRevisionId });

    const [allIngredients, allRecipes] = await Promise.all([
      dependencies.ingredients.listAll(),
      dependencies.recipes.listAll()
    ]);
    const next = createNextIngredientRevision(previous, input.draft);
    const graph = {
      ingredients: new Map(allIngredients.map(item => [item.id, item] as const)),
      recipes: new Map(allRecipes.map(item => [item.id, item] as const))
    };
    const roots = currentRecipeRoots(allRecipes);
    const plan = planIngredientChangeImpact({
      graph,
      previousIngredientRevisionId: previous.id,
      nextIngredientRevision: next,
      currentRecipeRevisionIds: roots.map(recipe => recipe.id),
      newRecipeRevisionIds: input.newRecipeRevisionIds,
      createdAt: input.createdAt
    });
    const event: AuditEvent = {
      id: input.eventId,
      type: "INGREDIENT_CHANGE_IMPACT_APPLIED",
      revisionId: next.id,
      reviewerId: input.actorId,
      occurredAt: input.createdAt
    };
    await dependencies.ingredients.persistChangeImpact({
      previousRevisionId: previous.id,
      expectedVersion: previous.version,
      expectedStatus: previous.status,
      nextIngredient: next,
      expectedRecipeGraph: allRecipes.map(recipe => ({
        id: recipe.id,
        recipeId: recipe.recipeId,
        version: recipe.version,
        status: recipe.status,
        lines: recipe.lines
      })),
      expectedRecipes: plan.impacts.map(impact => ({
        id: impact.previous.id,
        recipeId: impact.previous.recipeId,
        version: impact.previous.version,
        status: impact.previous.status
      })),
      recipeRevisions: plan.impacts.map(impact => impact.proposed),
      event
    });
    return { ingredient: next, impactedRecipes: plan.impacts.map(impact => impact.proposed) };
  });
}
