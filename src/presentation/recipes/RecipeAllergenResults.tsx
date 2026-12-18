import { ALLERGENS } from "../../domain/allergens/catalog";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";

const stateLabels: Record<string, string> = {
  CONTAINS: "Contains",
  MAY_CONTAIN: "May contain",
  ABSENT_VERIFIED: "Absent assertion",
  UNKNOWN: "Unknown"
};

const stateGlyphs: Record<string, string> = {
  CONTAINS: "■",
  MAY_CONTAIN: "▲",
  ABSENT_VERIFIED: "✓",
  UNKNOWN: "?"
};

export function RecipeAllergenResults({
  recipe,
  ingredients
}: {
  recipe: RecipeRevision;
  ingredients: readonly IngredientRevision[];
}) {
  if (recipe.calculatedAssertions.length === 0) {
    return (
      <div className="empty-dossier">
        <div className="empty-dossier__title">No calculation snapshot</div>
        <p className="empty-dossier__desc">
          No calculation snapshot exists for this revision. Calculate the allergen profile to create a new immutable recipe revision.
        </p>
      </div>
    );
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

  return (
    <section className="calc-dossier" aria-label={`Allergen calculation for ${recipe.name} version ${recipe.version}`}>
      <div className="calc-dossier__head">
        <div>
          <div className="dossier-header__eyebrow">DETERMINISTIC COMPOSITION RESULT</div>
          <h3>{recipe.name} · Calculated allergen profile (v{recipe.version})</h3>
        </div>
        <span className="calc-engine-tag">ENGINE v{recipe.calculationVersion}</span>
      </div>

      <div className="calc-summary-strip" aria-label="Allergen state totals">
        <div className="calc-summary-cell calc-summary-cell--contains">
          <strong>{counts.CONTAINS}</strong>
          <span>■ Contains</span>
        </div>
        <div className="calc-summary-cell calc-summary-cell--may_contain">
          <strong>{counts.MAY_CONTAIN}</strong>
          <span>▲ May contain</span>
        </div>
        <div className="calc-summary-cell calc-summary-cell--unknown">
          <strong>{counts.UNKNOWN}</strong>
          <span>? Unknown</span>
        </div>
        <div className="calc-summary-cell calc-summary-cell--absent_verified">
          <strong>{counts.ABSENT_VERIFIED}</strong>
          <span>✓ Absent assertions</span>
        </div>
      </div>

      <div className="calc-matrix-grid">
        {ALLERGENS.map(allergen => {
          const assertion = assertionById.get(allergen.id);
          const state = assertion?.state ?? "UNKNOWN";
          const sourceIds = assertion?.sourceRevisionIds ?? [];
          return (
            <div className={`calc-allergen-card calc-allergen-card--${state.toLowerCase()}`} key={allergen.id}>
              <div className="calc-allergen-card__top">
                <strong>{allergen.label}</strong>
                <span className={`allergen-state allergen-state--${state.toLowerCase()}`}>
                  {stateGlyphs[state] ?? "•"} {stateLabels[state] ?? state}
                </span>
              </div>
              <div className="calc-allergen-card__sources">
                {sourceIds.length === 0
                  ? "No source revision recorded"
                  : sourceIds
                      .map(id => {
                        const source = ingredientById.get(id);
                        return source ? `${source.name} · v${source.version}` : `Unresolved source · ${id.slice(0, 8)}`;
                      })
                      .join(" · ")}
              </div>
            </div>
          );
        })}
      </div>

      <p className="calc-disclaimer">
        This result covers ingredient composition only. It does not assess cross-contact. Calculation does not verify ingredient records or approve the recipe; UNKNOWN values and unverified dependencies remain approval blockers.
      </p>
    </section>
  );
}
