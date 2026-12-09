import { ALLERGENS } from "../../domain/allergens/catalog";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";

const stateLabels: Record<string, string> = {
  CONTAINS: "Contains",
  MAY_CONTAIN: "May contain",
  ABSENT_VERIFIED: "Absent assertion",
  UNKNOWN: "Unknown"
};

// Keep domain enum values out of CSS class syntax: semantic token classes use kebab-case.
const stateClassNames: Record<keyof typeof stateLabels, string> = {
  CONTAINS: "contains",
  MAY_CONTAIN: "may-contain",
  ABSENT_VERIFIED: "absent-verified",
  UNKNOWN: "unknown"
};

export function RecipeAllergenResults({ recipe, ingredients }: {
  recipe: RecipeRevision;
  ingredients: readonly IngredientRevision[];
}) {
  if (recipe.calculatedAssertions.length === 0) {
    return <div className="calculation-empty">No calculation snapshot exists for this revision. Calculate the allergen profile to create a new immutable recipe revision.</div>;
  }

  const ingredientById = new Map(ingredients.map(item => [item.id, item]));
  const assertionById = new Map(recipe.calculatedAssertions.map(item => [item.allergenId, item]));
  const resultStates = ALLERGENS.map(allergen => assertionById.get(allergen.id)?.state ?? "UNKNOWN");
  const counts = {
    CONTAINS: resultStates.filter(state => state === "CONTAINS").length,
    MAY_CONTAIN: resultStates.filter(state => state === "MAY_CONTAIN").length,
    UNKNOWN: resultStates.filter(state => state === "UNKNOWN").length,
    ABSENT_VERIFIED: resultStates.filter(state => state === "ABSENT_VERIFIED").length
  };

  return <section className="calculation-panel" aria-label={`Allergen calculation for ${recipe.name} version ${recipe.version}`}>
    <div className="calculation-panel__heading">
      <div><div className="eyebrow">DETERMINISTIC COMPOSITION RESULT</div><h3>Calculated allergen profile</h3></div>
      <span className="calculation-engine">ENGINE v{recipe.calculationVersion}</span>
    </div>
    <div className="calculation-summary" aria-label="Allergen state totals">
      <div><strong>{counts.CONTAINS}</strong><span>Contains</span></div>
      <div><strong>{counts.MAY_CONTAIN}</strong><span>May contain</span></div>
      <div><strong>{counts.UNKNOWN}</strong><span>Unknown</span></div>
      <div><strong>{counts.ABSENT_VERIFIED}</strong><span>Absent assertions</span></div>
    </div>
    <div className="calculation-allergen-grid">
      {ALLERGENS.map(allergen => {
        const assertion = assertionById.get(allergen.id);
        const state = assertion?.state ?? "UNKNOWN";
        const sourceIds = assertion?.sourceRevisionIds ?? [];
        return <div className="calculation-allergen" key={allergen.id}>
          <div className="calculation-allergen__main">
            <strong>{allergen.label}</strong>
            <span className={"allergen-state allergen-state--" + (stateClassNames[state as keyof typeof stateClassNames] ?? "unknown")}>{stateLabels[state] ?? state}</span>
          </div>
          <div className="calculation-allergen__sources">
            {sourceIds.length === 0 ? "No source revision recorded" : sourceIds.map(id => {
              const source = ingredientById.get(id);
              return source ? `${source.name} · v${source.version}` : `Unresolved source · ${id.slice(0, 8)}`;
            }).join(" · ")}
          </div>
        </div>;
      })}
    </div>
    <p className="calculation-disclaimer">This result covers ingredient composition only. It does not assess cross-contact. Calculation does not verify ingredient records or approve the recipe; UNKNOWN values and unverified dependencies remain approval blockers.</p>
  </section>;
}
