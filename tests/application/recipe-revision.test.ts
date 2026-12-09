import { describe, expect, it, vi } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";
import { reviseRecipeRevision } from "../../src/application/recipes/create-use-cases";
import type { IngredientRepositoryPort, RecipeRepositoryPort } from "../../src/application/ports";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const timestamp = "2026-12-09T09:00:00.000Z";

function ingredient(id = uuid(1), version = 1): IngredientRevision {
  return {
    id, ingredientId: uuid(2), version, name: "Plain flour", composition: "Wheat flour",
    status: "UNVERIFIED", evidenceIds: [], assertions: [], createdAt: timestamp
  };
}

function recipe(status: RecipeRevision["status"] = "DRAFT"): RecipeRevision {
  return {
    id: uuid(3), recipeId: uuid(4), version: 1, name: "Bread",
    lines: [{ kind: "INGREDIENT", ingredientRevisionId: uuid(1), quantity: 1, unit: "kg" }],
    status,
    calculatedAssertions: status === "APPROVED"
      ? ALLERGEN_IDS.map(allergenId => ({ allergenId, state: "CONTAINS" as const }))
      : [],
    calculationVersion: 2, createdAt: timestamp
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

describe("reviseRecipeRevision", () => {
  it("creates an immutable successor DRAFT and resets the allergen calculation", async () => {
    const source = recipe("APPROVED");
    const currentIngredient = ingredient();
    const createSuccessorWithAudit = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([currentIngredient]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source]),
        createSuccessorWithAudit
      })
    };

    const result = await reviseRecipeRevision({
      sourceRevisionId: source.id, newRevisionId: uuid(5),
      name: "Country bread",
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: currentIngredient.id, quantity: 1.25, unit: "kg" }],
      actorId: "operator-1", eventId: uuid(6), createdAt: timestamp
    }, dependencies);

    expect(result).toMatchObject({
      id: uuid(5), recipeId: source.recipeId, version: 2,
      name: "Country bread", status: "DRAFT", calculatedAssertions: []
    });
    expect(result.lines[0]).toMatchObject({ quantity: 1.25, unit: "kg" });
    expect(source.status).toBe("APPROVED");
    expect(source.name).toBe("Bread");
    expect(createSuccessorWithAudit).toHaveBeenCalledWith(result, expect.objectContaining({
      type: "RECIPE_REVISED", revisionId: result.id
    }), {
      sourceRevisionId: source.id, expectedVersion: source.version, expectedStatus: source.status
    });
  });

  it("rejects stale ingredient revisions before persistence", async () => {
    const source = recipe();
    const oldIngredient = ingredient(uuid(1), 1);
    const currentIngredient = ingredient(uuid(7), 2);
    const createSuccessorWithAudit = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([oldIngredient, currentIngredient]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source]),
        createSuccessorWithAudit
      })
    };

    await expect(reviseRecipeRevision({
      sourceRevisionId: source.id, newRevisionId: uuid(8), name: source.name,
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: oldIngredient.id, quantity: 1, unit: "kg" }],
      actorId: "operator-1", eventId: uuid(9), createdAt: timestamp
    }, dependencies)).rejects.toMatchObject({ code: "STALE_OR_MISSING_INGREDIENT_REVISION" });
    expect(createSuccessorWithAudit).not.toHaveBeenCalled();
  });

  it("rejects self-referencing sub-recipes", async () => {
    const source = recipe("APPROVED");
    const createSuccessorWithAudit = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source]),
        createSuccessorWithAudit
      })
    };

    await expect(reviseRecipeRevision({
      sourceRevisionId: source.id, newRevisionId: uuid(10), name: source.name,
      lines: [{ kind: "SUB_RECIPE", recipeRevisionId: source.id, quantity: 1, unit: "kg" }],
      actorId: "operator-1", eventId: uuid(11), createdAt: timestamp
    }, dependencies)).rejects.toMatchObject({ code: "INVALID_SUB_RECIPE_REVISION" });
    expect(createSuccessorWithAudit).not.toHaveBeenCalled();
  });

  it("rejects indirect self-reference through an approved sub-recipe", async () => {
    const source = recipe("APPROVED");
    const dependent = {
      ...recipe("APPROVED"),
      id: uuid(14),
      recipeId: uuid(15),
      name: "Dependent pastry",
      lines: [{ kind: "SUB_RECIPE" as const, recipeRevisionId: source.id, quantity: 1, unit: "kg" }]
    };
    const createSuccessorWithAudit = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source, dependent]),
        createSuccessorWithAudit
      })
    };

    await expect(reviseRecipeRevision({
      sourceRevisionId: source.id, newRevisionId: uuid(16), name: source.name,
      lines: [{ kind: "SUB_RECIPE", recipeRevisionId: dependent.id, quantity: 1, unit: "kg" }],
      actorId: "operator-1", eventId: uuid(17), createdAt: timestamp
    }, dependencies)).rejects.toMatchObject({ code: "INVALID_SUB_RECIPE_REVISION" });
    expect(createSuccessorWithAudit).not.toHaveBeenCalled();
  });

  it("does not revise a recipe while its human review is pending", async () => {
    const source = recipe("REVIEW_REQUIRED");
    const createSuccessorWithAudit = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([ingredient()]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(source),
        listAll: vi.fn().mockResolvedValue([source]),
        createSuccessorWithAudit
      })
    };

    await expect(reviseRecipeRevision({
      sourceRevisionId: source.id, newRevisionId: uuid(12), name: source.name,
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: uuid(1), quantity: 1, unit: "kg" }],
      actorId: "operator-1", eventId: uuid(13), createdAt: timestamp
    }, dependencies)).rejects.toMatchObject({ code: "RECIPE_NOT_REVISABLE" });
    expect(createSuccessorWithAudit).not.toHaveBeenCalled();
  });
});
