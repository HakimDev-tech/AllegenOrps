import { describe, expect, it, vi } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";
import { calculateRecipeRevision, createRecipeRevision } from "../../src/application/recipes/create-use-cases";
import { createIngredientRevision, reviseIngredientAndPropagate } from "../../src/application/ingredients/create-use-cases";
import type { IngredientRepositoryPort, RecipeRepositoryPort } from "../../src/application/ports";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const timestamp = "2026-12-08T12:00:00.000Z";

function verifiedIngredient(): IngredientRevision {
  return {
    id: uuid(1), ingredientId: uuid(2), version: 1, name: "Plain flour",
    composition: "Wheat flour", status: "VERIFIED", evidenceIds: [],
    createdAt: timestamp, verifiedAt: timestamp,
    assertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId, state: "ABSENT_VERIFIED", sourceId: "supplier-spec",
      evidenceScope: "complete ingredient specification", verifiedAt: timestamp,
      reviewerId: "reviewer-1"
    }))
  };
}

function draftRecipe(id = uuid(3)): RecipeRevision {
  return {
    id, recipeId: uuid(4), version: 1, name: "Bread",
    lines: [{ kind: "INGREDIENT", ingredientRevisionId: uuid(1), quantity: 1, unit: "kg" }],
    status: "DRAFT", calculatedAssertions: [], calculationVersion: 1, createdAt: timestamp
  };
}

const ingredientPort = (overrides: Partial<IngredientRepositoryPort>) => ({
  getByRevisionId: vi.fn(), listByIngredientId: vi.fn(), listAll: vi.fn(),
  createWithAudit: vi.fn(), persistChangeImpact: vi.fn(), persistReview: vi.fn(),
  ...overrides
}) satisfies IngredientRepositoryPort;

const recipePort = (overrides: Partial<RecipeRepositoryPort>) => ({
  getByRevisionId: vi.fn(), listByRecipeId: vi.fn(), listAll: vi.fn(),
  createWithAudit: vi.fn(), createSuccessorWithAudit: vi.fn(), persistReview: vi.fn(),
  ...overrides
}) satisfies RecipeRepositoryPort;

describe("application creation, calculation and impact workflows", () => {
  it("creates an initial ingredient revision with an audit event", async () => {
    const revision = { ...verifiedIngredient(), status: "UNVERIFIED" as const, assertions: [] };
    const createWithAudit = vi.fn().mockResolvedValue(undefined);
    const dependencies = { ingredients: ingredientPort({
      listByIngredientId: vi.fn().mockResolvedValue([]), createWithAudit
    }) };

    const result = await createIngredientRevision({
      revision, actorId: "reviewer-1", eventId: uuid(10)
    }, dependencies);

    expect(result.version).toBe(1);
    expect(result.status).toBe("UNVERIFIED");
    expect(createWithAudit).toHaveBeenCalledWith(result, expect.objectContaining({
      type: "INGREDIENT_CREATED", revisionId: revision.id
    }));
  });

  it("creates an initial recipe revision with an audit event", async () => {
    const revision = draftRecipe();
    const createWithAudit = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([verifiedIngredient()]) }),
      recipes: recipePort({ listByRecipeId: vi.fn().mockResolvedValue([]), listAll: vi.fn().mockResolvedValue([]), createWithAudit })
    };

    const result = await createRecipeRevision({
      revision, actorId: "reviewer-1", eventId: uuid(11)
    }, dependencies);

    expect(result.version).toBe(1);
    expect(result.status).toBe("DRAFT");
    expect(result.calculatedAssertions).toEqual([]);
    expect(createWithAudit).toHaveBeenCalledWith(result, expect.objectContaining({
      type: "RECIPE_CREATED", revisionId: revision.id
    }));
  });

  it("rejects a recipe that references a superseded ingredient revision", async () => {
    const oldIngredient = verifiedIngredient();
    const latestIngredient = { ...oldIngredient, id: uuid(12), version: 2 };
    const createWithAudit = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([oldIngredient, latestIngredient]) }),
      recipes: recipePort({
        listByRecipeId: vi.fn().mockResolvedValue([]),
        listAll: vi.fn().mockResolvedValue([]),
        createWithAudit
      })
    };

    await expect(createRecipeRevision({
      revision: draftRecipe(), actorId: "reviewer-1", eventId: uuid(13)
    }, dependencies)).rejects.toMatchObject({ code: "STALE_OR_MISSING_INGREDIENT_REVISION" });
    expect(createWithAudit).not.toHaveBeenCalled();
  });

  it("rejects a sub-recipe unless its latest revision is approved", async () => {
    const revision = {
      ...draftRecipe(),
      lines: [{ kind: "SUB_RECIPE" as const, recipeRevisionId: uuid(14), quantity: 1, unit: "kg" }]
    };
    const unapproved = {
      ...draftRecipe(uuid(14)),
      recipeId: uuid(15),
      status: "DRAFT" as const
    };
    const createWithAudit = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([]) }),
      recipes: recipePort({
        listByRecipeId: vi.fn().mockResolvedValue([]),
        listAll: vi.fn().mockResolvedValue([unapproved]),
        createWithAudit
      })
    };

    await expect(createRecipeRevision({
      revision, actorId: "reviewer-1", eventId: uuid(16)
    }, dependencies)).rejects.toMatchObject({ code: "INVALID_SUB_RECIPE_REVISION" });
    expect(createWithAudit).not.toHaveBeenCalled();
  });

  it("creates a calculated recipe as a new immutable revision with source provenance", async () => {
    const ingredient = verifiedIngredient();
    const source = draftRecipe();
    const createSuccessorWithAudit = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([ingredient]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source]),
        createSuccessorWithAudit
      })
    };

    const result = await calculateRecipeRevision({
      revisionId: source.id, newRevisionId: uuid(5), actorId: "reviewer-1",
      eventId: uuid(6), calculatedAt: timestamp
    }, dependencies);

    expect(result.unresolvedDependencyIds).toEqual([]);
    expect(result.revision.id).toBe(uuid(5));
    expect(result.revision.version).toBe(2);
    expect(result.revision.status).toBe("DRAFT");
    expect(result.revision.calculatedAssertions).toHaveLength(14);
    expect(result.revision.calculatedAssertions[0]?.sourceRevisionIds).toContain(ingredient.id);
    expect(source.calculatedAssertions).toEqual([]);
    expect(createSuccessorWithAudit).toHaveBeenCalledWith(result.revision,
      expect.objectContaining({ type: "RECIPE_RECALCULATED", revisionId: uuid(5) }),
      { sourceRevisionId: source.id, expectedVersion: source.version, expectedStatus: "DRAFT" });
  });

  it("retains missing ingredient dependencies as UNKNOWN and reports their exact IDs", async () => {
    const source = draftRecipe();
    const createSuccessorWithAudit = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source]),
        createSuccessorWithAudit
      })
    };

    const result = await calculateRecipeRevision({
      revisionId: source.id, newRevisionId: uuid(17), actorId: "reviewer-1",
      eventId: uuid(18), calculatedAt: timestamp
    }, dependencies);

    expect(result.unresolvedDependencyIds).toEqual([uuid(1)]);
    expect(result.revision.calculatedAssertions).toHaveLength(14);
    expect(result.revision.calculatedAssertions.every(item => item.state === "UNKNOWN")).toBe(true);
    expect(result.revision.status).toBe("DRAFT");
  });

  it("does not recalculate a recipe outside the DRAFT state", async () => {
    const source = { ...draftRecipe(), status: "REVIEW_REQUIRED" as const };
    const createSuccessorWithAudit = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([verifiedIngredient()]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source]),
        createSuccessorWithAudit
      })
    };

    await expect(calculateRecipeRevision({
      revisionId: source.id, newRevisionId: uuid(19), actorId: "reviewer-1",
      eventId: uuid(20), calculatedAt: timestamp
    }, dependencies)).rejects.toMatchObject({ code: "RECIPE_NOT_RECALCULABLE" });
    expect(createSuccessorWithAudit).not.toHaveBeenCalled();
  });

  it("persists ingredient and all dependent recipe revisions as one audited change set", async () => {
    const previous = { ...verifiedIngredient(), status: "UNVERIFIED" as const, assertions: [] };
    const recipe = draftRecipe();
    const persistChangeImpact = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({
        getByRevisionId: vi.fn().mockResolvedValue(previous),
        listAll: vi.fn().mockResolvedValue([previous]),
        persistChangeImpact
      }),
      recipes: recipePort({ listAll: vi.fn().mockResolvedValue([recipe]) })
    };

    const result = await reviseIngredientAndPropagate({
      previousRevisionId: previous.id,
      draft: {
        id: uuid(7), createdAt: timestamp, name: previous.name,
        composition: "Updated supplier specification", assertions: [], evidenceIds: []
      },
      actorId: "reviewer-1", eventId: uuid(8), createdAt: timestamp,
      newRecipeRevisionIds: new Map([[recipe.id, uuid(9)]])
    }, dependencies);

    expect(result.ingredient.version).toBe(2);
    expect(result.ingredient.status).toBe("UNVERIFIED");
    expect(result.impactedRecipes).toHaveLength(1);
    expect(result.impactedRecipes[0]).toMatchObject({
      id: uuid(9), status: "REVIEW_REQUIRED", calculatedAssertions: []
    });
    expect(persistChangeImpact).toHaveBeenCalledWith(expect.objectContaining({
      previousRevisionId: previous.id,
      expectedVersion: 1,
      expectedRecipeGraph: [{
        id: recipe.id, recipeId: recipe.recipeId, version: recipe.version,
        status: recipe.status, lines: recipe.lines
      }],
      expectedRecipes: [{ id: recipe.id, recipeId: recipe.recipeId, version: 1, status: "DRAFT" }],
      recipeRevisions: result.impactedRecipes
    }));
  });
});
