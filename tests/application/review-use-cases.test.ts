import { describe, expect, it, vi } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";
import { RECIPE_CALCULATION_VERSION } from "../../src/domain/recipes/aggregate-allergens";
import { verifyIngredient } from "../../src/application/ingredients/review-use-cases";
import { approveRecipe, rejectRecipe, submitRecipe } from "../../src/application/recipes/review-use-cases";
import type { IngredientRepositoryPort, RecipeRepositoryPort } from "../../src/application/ports";

const actor = { reviewerId: "reviewer-1", reviewedAt: "2026-12-08T12:00:00.000Z" };
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function ingredient(): IngredientRevision {
  return {
    id: uuid(1), ingredientId: uuid(2), version: 1, name: "Wheat flour",
    composition: "Wheat", status: "UNVERIFIED", evidenceIds: [],
    createdAt: actor.reviewedAt,
    assertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId, state: "UNKNOWN", sourceId: "supplier-spec", evidenceScope: "full ingredient specification"
    }))
  };
}

function verifiedIngredient(): IngredientRevision {
  return {
    ...ingredient(),
    status: "VERIFIED",
    verifiedAt: actor.reviewedAt,
    assertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId, state: "ABSENT_VERIFIED", sourceId: "supplier-spec",
      evidenceScope: "full ingredient specification", verifiedAt: actor.reviewedAt,
      reviewerId: actor.reviewerId
    }))
  };
}

function recipe(): RecipeRevision {
  return {
    id: uuid(3), recipeId: uuid(4), version: 1, name: "Bread",
    lines: [{ kind: "INGREDIENT", ingredientRevisionId: uuid(1), quantity: 1, unit: "kg" }],
    status: "DRAFT", calculationVersion: RECIPE_CALCULATION_VERSION, createdAt: actor.reviewedAt,
    calculatedAssertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId, state: "UNKNOWN", sourceRevisionIds: [uuid(1)]
    }))
  };
}

const ingredientPort = (overrides: Partial<IngredientRepositoryPort> = {}) => ({
  getByRevisionId: vi.fn(), listByIngredientId: vi.fn(), listAll: vi.fn(),
  createWithAudit: vi.fn(), persistChangeImpact: vi.fn(), persistReview: vi.fn(),
  ...overrides
}) satisfies IngredientRepositoryPort;

const recipePort = (overrides: Partial<RecipeRepositoryPort> = {}) => ({
  getByRevisionId: vi.fn(), listByRecipeId: vi.fn(), listAll: vi.fn(),
  createWithAudit: vi.fn(), createSuccessorWithAudit: vi.fn(), persistReview: vi.fn(),
  ...overrides
}) satisfies RecipeRepositoryPort;

describe("application review use cases", () => {
  it("persists an ingredient verification with its expected previous state", async () => {
    const current = ingredient();
    const persistReview = vi.fn().mockResolvedValue(undefined);
    const dependencies = { ingredients: ingredientPort({ getByRevisionId: vi.fn().mockResolvedValue(current), persistReview }) };
    const result = await verifyIngredient({ revisionId: current.id, actor, eventId: uuid(5) }, dependencies);
    expect(result.revision.status).toBe("VERIFIED");
    expect(persistReview).toHaveBeenCalledWith(result, "UNVERIFIED");
  });

  it("returns a typed not-found error without attempting a write", async () => {
    const persistReview = vi.fn();
    const dependencies = { ingredients: ingredientPort({ getByRevisionId: vi.fn().mockResolvedValue(undefined), persistReview }) };
    await expect(verifyIngredient({ revisionId: uuid(9), actor, eventId: uuid(6) }, dependencies))
      .rejects.toMatchObject({ name: "ApplicationError", code: "INGREDIENT_REVISION_NOT_FOUND" });
    expect(persistReview).not.toHaveBeenCalled();
  });

  it("derives submission guards from the persisted graph instead of trusting caller-supplied context", async () => {
    const current = recipe();
    const persistReview = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([ingredient()]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(current),
        listAll: vi.fn().mockResolvedValue([current]),
        persistReview
      })
    };
    const result = await submitRecipe({ revisionId: current.id, actor, eventId: uuid(7) }, dependencies);
    expect(result.revision.status).toBe("REVIEW_REQUIRED");
    expect(persistReview).toHaveBeenCalledWith(result, "DRAFT", current.version);
  });

  it("blocks submission when the stored calculation snapshot does not match its dependencies", async () => {
    const current = {
      ...recipe(),
      calculatedAssertions: recipe().calculatedAssertions.map(item => ({ ...item, sourceRevisionIds: [] }))
    };
    const persistReview = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([ingredient()]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(current),
        listAll: vi.fn().mockResolvedValue([current]),
        persistReview
      })
    };
    await expect(submitRecipe({ revisionId: current.id, actor, eventId: uuid(8) }, dependencies))
      .rejects.toMatchObject({ name: "ApplicationError", code: "STALE_CALCULATION_SNAPSHOT" });
    expect(persistReview).not.toHaveBeenCalled();
  });

  it("derives approval dependencies and approves only a current, fully verified snapshot", async () => {
    const source = recipe();
    const current: RecipeRevision = {
      ...source,
      status: "REVIEW_REQUIRED",
      calculatedAssertions: ALLERGEN_IDS.map(allergenId => ({
        allergenId, state: "ABSENT_VERIFIED", sourceRevisionIds: [uuid(1)]
      }))
    };
    const persistReview = vi.fn().mockResolvedValue(undefined);
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([verifiedIngredient()]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(current),
        listAll: vi.fn().mockResolvedValue([current]),
        persistReview
      })
    };
    const result = await approveRecipe({ revisionId: current.id, actor, eventId: uuid(9) }, dependencies);
    expect(result.revision.status).toBe("APPROVED");
    expect(persistReview).toHaveBeenCalledWith(result, "REVIEW_REQUIRED", current.version);
  });

  it("blocks submission of a historical recipe revision", async () => {
    const current = recipe();
    const later = { ...current, id: uuid(11), version: 2 };
    const persistReview = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([ingredient()]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(current),
        listAll: vi.fn().mockResolvedValue([current, later]),
        persistReview
      })
    };
    await expect(submitRecipe({ revisionId: current.id, actor, eventId: uuid(12) }, dependencies))
      .rejects.toMatchObject({ name: "ApplicationError", code: "STALE_RECIPE_REVISION" });
    expect(persistReview).not.toHaveBeenCalled();
  });

  it("preserves domain error codes at the application boundary", async () => {
    const current = ingredient();
    const dependencies = { ingredients: ingredientPort({ getByRevisionId: vi.fn().mockResolvedValue(current) }) };
    await expect(verifyIngredient({
      revisionId: current.id, actor: { reviewerId: "", reviewedAt: actor.reviewedAt }, eventId: uuid(10)
    }, dependencies)).rejects.toMatchObject({ name: "ApplicationError", code: "MISSING_REVIEWER" });
  });

  it("blocks rejection of a historical recipe revision", async () => {
    const current: RecipeRevision = { ...recipe(), status: "REVIEW_REQUIRED" };
    const later = { ...current, id: uuid(13), version: 2 };
    const persistReview = vi.fn();
    const dependencies = {
      ingredients: ingredientPort({ listAll: vi.fn().mockResolvedValue([ingredient()]) }),
      recipes: recipePort({
        getByRevisionId: vi.fn().mockResolvedValue(current),
        listAll: vi.fn().mockResolvedValue([current, later]),
        persistReview
      })
    };
    await expect(rejectRecipe({
      revisionId: current.id, actor, eventId: uuid(14), reason: "Incorrect recipe declaration"
    }, dependencies)).rejects.toMatchObject({ name: "ApplicationError", code: "STALE_RECIPE_REVISION" });
    expect(persistReview).not.toHaveBeenCalled();
  });
});
