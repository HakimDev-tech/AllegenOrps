import { describe, expect, it } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";
import {
  approveRecipeRevision,
  rejectIngredientRevision,
  rejectRecipeRevision,
  submitRecipeForReview,
  verifyIngredientRevision
} from "../../src/domain/workflow/review-workflow";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const actor = { reviewerId: "reviewer-1", reviewedAt: "2026-02-01T12:00:00Z" };

function ingredient(status: IngredientRevision["status"] = "UNVERIFIED"): IngredientRevision {
  return {
    id: id(1), ingredientId: id(2), version: 1, name: "Wheat flour", composition: "Wheat",
    status, evidenceIds: [], createdAt: "2026-01-01T00:00:00Z",
    assertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId, state: "UNKNOWN" as const, sourceId: "supplier-spec-1", evidenceScope: "full supplier specification"
    }))
  };
}

function recipe(status: RecipeRevision["status"] = "DRAFT", state: "UNKNOWN" | "ABSENT_VERIFIED" = "ABSENT_VERIFIED"): RecipeRevision {
  return {
    id: id(3), recipeId: id(4), version: 1, name: "Test loaf",
    lines: [{ kind: "INGREDIENT", ingredientRevisionId: id(1), quantity: 1, unit: "kg" }],
    status,
    calculatedAssertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId, state, ...(state === "ABSENT_VERIFIED" ? {
        sourceId: "calculation-1", evidenceScope: "complete recipe calculation", verifiedAt: "2026-01-01T00:00:00Z"
      } : {})
    })),
    calculationVersion: 1, createdAt: "2026-01-01T00:00:00Z"
  };
}

describe("ingredient review workflow", () => {
  it("verifies only a complete 14-allergen declaration with evidence scope", () => {
    const result = verifyIngredientRevision(ingredient(), actor, id(10));
    expect(result.revision.status).toBe("VERIFIED");
    expect(result.revision.verifiedAt).toBe(actor.reviewedAt);
    expect(result.revision.assertions).toHaveLength(14);
    expect(result.revision.assertions.every(x => x.reviewerId === actor.reviewerId && x.verifiedAt === actor.reviewedAt)).toBe(true);
    expect(result.event.type).toBe("INGREDIENT_VERIFIED");
  });

  it("fails closed when an assertion or its evidence scope is missing", () => {
    const incomplete = ingredient();
    expect(() => verifyIngredientRevision({ ...incomplete, assertions: incomplete.assertions.slice(1) }, actor, id(11))).toThrow();
    expect(() => verifyIngredientRevision({
      ...incomplete, assertions: incomplete.assertions.map((x, i) => i === 0 ? { ...x, sourceId: undefined } : x)
    }, actor, id(12))).toThrow();
  });

  it("rejects an ingredient with a mandatory reason and preserves the source revision", () => {
    const source = ingredient();
    const result = rejectIngredientRevision(source, actor, id(13), "Supplier specification is incomplete.");
    expect(result.revision.status).toBe("REJECTED");
    expect(result.event).toMatchObject({ type: "INGREDIENT_REJECTED", reason: "Supplier specification is incomplete." });
    expect(source.status).toBe("UNVERIFIED");
    expect(() => rejectIngredientRevision(source, actor, id(14), "  ")).toThrow();
  });
});

describe("recipe review workflow", () => {
  it("submits a current, fully calculated draft for human review", () => {
    const result = submitRecipeForReview(recipe(), actor, id(20), { calculationVersion: 1, unresolvedDependencyIds: [] });
    expect(result.revision.status).toBe("REVIEW_REQUIRED");
    expect(result.event.type).toBe("RECIPE_SUBMITTED");
  });

  it("blocks stale calculations, unresolved dependencies and incomplete allergen coverage at submission", () => {
    expect(() => submitRecipeForReview(recipe(), actor, id(21), { calculationVersion: 2, unresolvedDependencyIds: [] })).toThrow();
    expect(() => submitRecipeForReview(recipe(), actor, id(22), { calculationVersion: 1, unresolvedDependencyIds: [id(99)] })).toThrow();
    const duplicateCoverage = recipe();
    duplicateCoverage.calculatedAssertions = [
      ...duplicateCoverage.calculatedAssertions.slice(0, 13),
      { ...duplicateCoverage.calculatedAssertions[0] }
    ];
    expect(() => submitRecipeForReview(duplicateCoverage, actor, id(29), { calculationVersion: 1, unresolvedDependencyIds: [] })).toThrow();
  });

  it("approves only a review-required recipe passing the existing domain gate", () => {
    const target = recipe("REVIEW_REQUIRED");
    const verifiedIngredient: IngredientRevision = {
      ...ingredient("VERIFIED"), verifiedAt: actor.reviewedAt,
      assertions: ALLERGEN_IDS.map(allergenId => ({
        allergenId, state: "ABSENT_VERIFIED" as const, sourceId: "supplier-spec-1",
        evidenceScope: "full supplier specification", verifiedAt: actor.reviewedAt, reviewerId: actor.reviewerId
      }))
    };
    const result = approveRecipeRevision(target, actor, id(23), {
      ingredients: new Map([[verifiedIngredient.id, verifiedIngredient]]),
      recipes: new Map(), unresolvedDependencyIds: [], calculationVersion: 1
    });
    expect(result.revision.status).toBe("APPROVED");
    expect(result.event.type).toBe("RECIPE_APPROVED");
    expect(target.status).toBe("REVIEW_REQUIRED");
  });

  it("blocks approval when any allergen remains unknown", () => {
    const target = recipe("REVIEW_REQUIRED", "UNKNOWN");
    const verifiedIngredient: IngredientRevision = {
      ...ingredient("VERIFIED"), verifiedAt: actor.reviewedAt
    };
    expect(() => approveRecipeRevision(target, actor, id(24), {
      ingredients: new Map([[verifiedIngredient.id, verifiedIngredient]]),
      recipes: new Map(), unresolvedDependencyIds: [], calculationVersion: 1
    })).toThrow();
  });

  it("rejects only a pending recipe and requires a reason", () => {
    const target = recipe("REVIEW_REQUIRED");
    const result = rejectRecipeRevision(target, actor, id(25), "Allergen evidence needs clarification.");
    expect(result.revision.status).toBe("REJECTED");
    expect(result.event).toMatchObject({ type: "RECIPE_REJECTED", reason: "Allergen evidence needs clarification." });
    expect(target.status).toBe("REVIEW_REQUIRED");
    expect(() => rejectRecipeRevision(target, actor, id(26), " ")).toThrow();
    expect(() => approveRecipeRevision(recipe("DRAFT"), actor, id(27), {
      ingredients: new Map(), recipes: new Map(), unresolvedDependencyIds: [], calculationVersion: 1
    })).toThrow();
  });

  it("requires a reviewer and a valid event ID", () => {
    expect(() => submitRecipeForReview(recipe(), { ...actor, reviewerId: " " }, id(28), {
      calculationVersion: 1, unresolvedDependencyIds: []
    })).toThrow();
    expect(() => submitRecipeForReview(recipe(), actor, id(3), {
      calculationVersion: 1, unresolvedDependencyIds: []
    })).toThrow();
  });
});
