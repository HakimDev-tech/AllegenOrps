import { describe, expect, it } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import { assertRecipeCanBeApproved } from "../../src/domain/recipes/approval";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const timestamp = "2026-12-09T10:00:00.000Z";

function assertions() {
  return ALLERGEN_IDS.map(allergenId => ({
    allergenId,
    state: "ABSENT_VERIFIED" as const,
    sourceId: "approved-snapshot",
    evidenceScope: "complete recipe review",
    verifiedAt: timestamp
  }));
}

describe("recipe approval aggregate boundaries", () => {
  it("rejects a sub-recipe that references another revision of the same recipe aggregate", () => {
    const recipeId = uuid(1);
    const previous: RecipeRevision = {
      id: uuid(2),
      recipeId,
      version: 1,
      name: "Bread v1",
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: uuid(3), quantity: 1, unit: "kg" }],
      status: "APPROVED",
      calculatedAssertions: assertions(),
      calculationVersion: 1,
      createdAt: timestamp
    };
    const current: RecipeRevision = {
      id: uuid(4),
      recipeId,
      version: 2,
      name: "Bread v2",
      lines: [{ kind: "SUB_RECIPE", recipeRevisionId: previous.id, quantity: 1, unit: "batch" }],
      status: "REVIEW_REQUIRED",
      calculatedAssertions: assertions(),
      calculationVersion: 1,
      createdAt: timestamp
    };

    expect(() => assertRecipeCanBeApproved(current, {
      ingredients: new Map(),
      recipes: new Map([[previous.id, previous], [current.id, current]]),
      unresolvedDependencyIds: [],
      calculationVersion: 1
    })).toThrow("another revision of the same recipe aggregate");
  });
});
