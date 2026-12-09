import { ALLERGENS } from "../../domain/allergens/catalog";
import { RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import type { RecipeRevision } from "../../domain/recipes/recipe";

/**
 * UI readiness indicator only. The application review use case independently
 * recomputes and validates the exact dependency graph before submission.
 */
export function isCurrentCalculationSnapshot(
  revision: Pick<RecipeRevision, "calculationVersion" | "calculatedAssertions">
): boolean {
  const assertions = revision.calculatedAssertions;
  if (revision.calculationVersion !== RECIPE_CALCULATION_VERSION || assertions.length !== ALLERGENS.length) {
    return false;
  }
  const allergenIds = new Set(assertions.map(assertion => assertion.allergenId));
  return allergenIds.size === ALLERGENS.length && ALLERGENS.every(allergen => allergenIds.has(allergen.id));
}
