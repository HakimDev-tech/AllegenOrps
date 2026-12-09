import { ALLERGENS } from "../../domain/allergens/catalog";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import type { CrossContactRevision } from "../../domain/cross-contact/cross-contact";
import { RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";

export type CsvRow = readonly (string | number | boolean | null | undefined)[];

function csvCell(value: CsvRow[number]): string {
  let text = value === null || value === undefined ? "" : String(value);
  const firstNonWhitespace = text.trimStart()[0];
  if (firstNonWhitespace && "=+-@".includes(firstNonWhitespace)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function toCsv(rows: readonly CsvRow[]): string {
  return rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function buildRecipeMatrixRows(recipes: readonly RecipeRevision[], ingredients: readonly IngredientRevision[]): CsvRow[] {
  const ingredientById = new Map(ingredients.map(item => [item.id, item]));
  const rows: CsvRow[] = [[
    "record_type", "recipe_id", "recipe_revision_id", "recipe_name", "recipe_version",
    "recipe_status", "calculation_version", "calculation_snapshot_complete", "allergen_id",
    "allergen_label", "composition_state", "source_revision_ids", "source_ingredient_names",
    "created_at"
  ]];
  for (const recipe of recipes.filter(item => item.status !== "SUPERSEDED")) {
    const assertions = new Map(recipe.calculatedAssertions.map(item => [item.allergenId, item]));
    const hasExactlyOneResultPerAllergen =
      recipe.calculatedAssertions.length === ALLERGENS.length &&
      assertions.size === ALLERGENS.length &&
      ALLERGENS.every(allergen => assertions.has(allergen.id));
    const snapshotComplete =
      recipe.calculationVersion === RECIPE_CALCULATION_VERSION && hasExactlyOneResultPerAllergen;
    for (const allergen of ALLERGENS) {
      const assertion = assertions.get(allergen.id);
      const sourceIds = assertion?.sourceRevisionIds ?? [];
      const sourceNames = sourceIds.map(id => {
        const source = ingredientById.get(id);
        return source ? `${source.name} v${source.version} [${source.status}] (${source.id})` : `Unresolved revision ${id}`;
      });
      rows.push([
        "RECIPE_COMPOSITION", recipe.recipeId, recipe.id, recipe.name, recipe.version,
        recipe.status, recipe.calculationVersion, snapshotComplete ? "YES" : "NO", allergen.id,
        allergen.label, assertion?.state ?? "UNKNOWN", sourceIds.join(" | "),
        sourceNames.join(" | "), recipe.createdAt
      ]);
    }
  }
  return rows;
}

export function buildIngredientMatrixRows(ingredients: readonly IngredientRevision[]): CsvRow[] {
  const rows: CsvRow[] = [[
    "record_type", "ingredient_id", "ingredient_revision_id", "ingredient_name", "brand",
    "supplier", "supplier_reference", "ingredient_status", "allergen_id", "allergen_label",
    "assertion_state", "source_reference", "evidence_scope", "verified_at", "reviewer_id", "created_at"
  ]];
  for (const ingredient of ingredients) {
    const assertions = new Map(ingredient.assertions.map(item => [item.allergenId, item]));
    for (const allergen of ALLERGENS) {
      const assertion = assertions.get(allergen.id);
      rows.push([
        "INGREDIENT_ASSERTION", ingredient.ingredientId, ingredient.id, ingredient.name,
        ingredient.brand, ingredient.supplierName, ingredient.supplierReference, ingredient.status,
        allergen.id, allergen.label, assertion?.state ?? "UNKNOWN", assertion?.sourceId,
        assertion?.evidenceScope, assertion?.verifiedAt, assertion?.reviewerId, ingredient.createdAt
      ]);
    }
  }
  return rows;
}

export function latestCrossContactRecords(records: readonly CrossContactRevision[]): CrossContactRevision[] {
  const latest = new Map<string, CrossContactRevision>();
  for (const record of records) {
    const current = latest.get(record.recordId);
    if (!current || record.version > current.version) latest.set(record.recordId, record);
  }
  return [...latest.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function buildCrossContactRows(records: readonly CrossContactRevision[]): CsvRow[] {
  const rows: CsvRow[] = [[
    "record_type", "record_id", "revision_id", "version", "status", "title", "scope",
    "recipe_id", "process_stage", "transfer_source", "location", "allergen_scope",
    "allergen_ids", "scenario", "declared_controls", "responsible_person", "review_due",
    "evidence_reference", "reviewed_at", "reviewer_id", "created_at"
  ]];
  for (const record of latestCrossContactRecords(records)) {
    rows.push([
      "CROSS_CONTACT_DECLARATION", record.recordId, record.id, record.version, record.status,
      record.title, record.scope, record.recipeId, record.stage, record.source, record.location,
      record.allergenScope, record.allergenIds.join(" | "), record.scenario, record.controlMeasures,
      record.responsiblePerson, record.reviewDueAt, record.evidenceReference, record.reviewedAt,
      record.reviewerId, record.createdAt
    ]);
  }
  return rows;
}
