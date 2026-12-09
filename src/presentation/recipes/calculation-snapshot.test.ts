import { describe, expect, it } from "vitest";
import { ALLERGENS } from "../../domain/allergens/catalog";
import { RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { isCurrentCalculationSnapshot } from "./calculation-snapshot";

function snapshot(overrides: Partial<Pick<RecipeRevision, "calculationVersion" | "calculatedAssertions">> = {}) {
  return {
    calculationVersion: RECIPE_CALCULATION_VERSION,
    calculatedAssertions: ALLERGENS.map(allergen => ({
      allergenId: allergen.id,
      state: "UNKNOWN" as const,
      sourceRevisionIds: []
    })),
    ...overrides
  } as Pick<RecipeRevision, "calculationVersion" | "calculatedAssertions">;
}

describe("isCurrentCalculationSnapshot", () => {
  it("accepts the current engine with all 14 distinct allergen categories", () => {
    expect(isCurrentCalculationSnapshot(snapshot())).toBe(true);
  });

  it("rejects snapshots produced by an outdated calculation engine", () => {
    expect(isCurrentCalculationSnapshot(snapshot({ calculationVersion: "outdated" })).toBe(false);
  });

  it("rejects snapshots with a missing category", () => {
    expect(isCurrentCalculationSnapshot(snapshot({
      calculatedAssertions: snapshot().calculatedAssertions.slice(1)
    }))).toBe(false);
  });

  it("rejects 14 entries when one allergen category is duplicated", () => {
    const assertions = [...snapshot().calculatedAssertions];
    assertions[13] = { ...assertions[13], allergenId: assertions[0].allergenId };
    expect(isCurrentCalculationSnapshot(snapshot({ calculatedAssertions: assertions })).toBe(false);
  });

  it("rejects extra entries even when all categories are present", () => {
    const assertions = [...snapshot().calculatedAssertions, snapshot().calculatedAssertions[0]];
    expect(isCurrentCalculationSnapshot(snapshot({ calculatedAssertions: assertions })).toBe(false);
  });
});
