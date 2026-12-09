import { describe, expect, it } from "vitest";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";
import type { CrossContactRevision } from "../../src/domain/cross-contact/cross-contact";
import {
  buildCrossContactRows,
  buildIngredientMatrixRows,
  buildRecipeMatrixRows,
  latestCrossContactRecords,
  toCsv
} from "../../src/presentation/exports/export-utils";
import { ALLERGENS } from "../../src/domain/allergens/catalog";
import { RECIPE_CALCULATION_VERSION } from "../../src/domain/recipes/aggregate-allergens";

const ingredient: IngredientRevision = {
  id: "ingredient-revision-1", ingredientId: "ingredient-1", version: 1,
  name: "Plain flour", supplierName: "Mill Co", composition: "Wheat flour",
  assertions: [{ allergenId: "CEREALS_CONTAINING_GLUTEN", state: "CONTAINS", sourceId: "supplier-spec-1", evidenceScope: "Product specification" }],
  status: "UNVERIFIED", evidenceIds: [], createdAt: "2026-12-08T10:00:00.000Z"
};

const recipe: RecipeRevision = {
  id: "recipe-revision-1", recipeId: "recipe-1", version: 1, name: "Bread",
  lines: [{ kind: "INGREDIENT", ingredientRevisionId: ingredient.id, quantity: 1, unit: "kg" }],
  status: "DRAFT",
  calculatedAssertions: ALLERGENS.map(allergen => ({
    allergenId: allergen.id,
    state: allergen.id === "CEREALS_CONTAINING_GLUTEN" ? "CONTAINS" as const : "ABSENT_VERIFIED" as const,
    sourceRevisionIds: allergen.id === "CEREALS_CONTAINING_GLUTEN" ? [ingredient.id] : []
  })),
  calculationVersion: RECIPE_CALCULATION_VERSION,
  createdAt: "2026-12-08T11:00:00.000Z"
};

function crossContact(overrides: Partial<CrossContactRevision> = {}): CrossContactRevision {
  return {
    id: "cross-revision-1", recordId: "cross-record-1", version: 1,
    title: "Shared mixer", scope: "WORKSPACE", stage: "PREPARATION",
    source: "SHARED_EQUIPMENT", allergenScope: "UNKNOWN", allergenIds: [],
    scenario: "Mixer is shared between dough batches during one shift.",
    status: "DRAFT", createdAt: "2026-12-08T12:00:00.000Z", ...overrides
  };
}

describe("operational export builders", () => {
  it("creates exactly fourteen composition rows per current recipe and keeps missing states UNKNOWN", () => {
    const recipeWithMissingCategory = {
      ...recipe,
      calculatedAssertions: recipe.calculatedAssertions.filter(
        assertion => assertion.allergenId !== ALLERGENS[1].id
      )
    };
    const rows = buildRecipeMatrixRows([recipeWithMissingCategory], [ingredient]);
    expect(rows).toHaveLength(ALLERGENS.length + 1);
    expect(rows[1]).toContain("CONTAINS");
    expect(rows[1]).toContain("ingredient-revision-1");
    expect(rows[2]).toContain("UNKNOWN");
  });

  it("marks snapshots with duplicate allergen results as incomplete", () => {
    const duplicated = {
      ...recipe,
      calculatedAssertions: [...recipe.calculatedAssertions, recipe.calculatedAssertions[0]]
    };
    const rows = buildRecipeMatrixRows([duplicated], [ingredient]);
    expect(rows[1]).toContain("NO");
  });

  it("marks a partial fourteen-category snapshot as incomplete", () => {
    const partial = { ...recipe, calculatedAssertions: recipe.calculatedAssertions.slice(0, 13) };
    const rows = buildRecipeMatrixRows([partial], [ingredient]);
    expect(rows[1]).toContain("NO");
  });

  it("marks absent or outdated calculation snapshots as incomplete without manufacturing negative states", () => {
    const stale = { ...recipe, calculatedAssertions: [], calculationVersion: 1 };
    const rows = buildRecipeMatrixRows([stale], [ingredient]);
    expect(rows[1]).toContain("NO");
    expect(rows[1]).toContain("UNKNOWN");
  });

  it("excludes superseded recipe revisions from the operational matrix", () => {
    const rows = buildRecipeMatrixRows([{ ...recipe, status: "SUPERSEDED" }], [ingredient]);
    expect(rows).toHaveLength(1);
  });

  it("exports fourteen ingredient assertion rows and preserves evidence provenance", () => {
    const rows = buildIngredientMatrixRows([ingredient]);
    expect(rows).toHaveLength(ALLERGENS.length + 1);
    expect(rows[1]).toContain("supplier-spec-1");
    expect(rows[1]).toContain("UNVERIFIED");
    expect(rows[1]).toContain("Product specification");
    expect(rows[2]).toContain("UNKNOWN");
  });

  it("exports only the latest cross-contact revision per stable record", () => {
    const first = crossContact();
    const second = crossContact({ id: "cross-revision-2", version: 2, status: "REVIEW_REQUIRED", scenario: "Updated shared mixer scenario after process change." });
    expect(latestCrossContactRecords([first, second])).toEqual([second]);
    const rows = buildCrossContactRows([first, second]);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain("cross-revision-2");
    expect(rows[1]).toContain("REVIEW_REQUIRED");
  });

  it("quotes CSV fields and neutralizes spreadsheet formula injection", () => {
    const csv = toCsv([["name", "value"], ["Flour, white", "=HYPERLINK(\"https://invalid\")"]]);
    expect(csv).toContain('"Flour, white"');
    expect(csv).toContain(`"'=HYPERLINK(""https://invalid"")"`);
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("preserves empty and whitespace-only CSV fields without adding formula markers", () => {
    expect(toCsv([["empty", "null", "spaces"], ["", null, "   "]]))
      .toBe('"empty","null","spaces"\r\n"","","   "\r\n');
  });

  it("neutralizes formula prefixes after leading whitespace", () => {
    expect(toCsv([["  =1+1", "\t@SUM(A1:A2)"]]))
      .toBe('"\'  =1+1","\'\\t@SUM(A1:A2)"\r\n');
  });
});
