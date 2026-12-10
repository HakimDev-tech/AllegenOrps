import { ALLERGENS } from "../../domain/allergens/catalog";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";

const stateGlyphs: Record<string, string> = {
  CONTAINS: "■",
  MAY_CONTAIN: "▲",
  UNKNOWN: "?",
  ABSENT_VERIFIED: "✓"
};

function formatDateTime(iso?: string): string {
  if (!iso) return "Not recorded";
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(parsed));
}

export function IngredientRecordDetails({
  ingredient,
  revisions
}: {
  ingredient: IngredientRevision;
  revisions: readonly IngredientRevision[];
}) {
  const orderedRevisions = [...revisions].sort((a, b) => b.version - a.version);
  const assertionById = new Map(ingredient.assertions.map(item => [item.allergenId, item]));

  return (
    <section className="dossier-panel" aria-label={`Details and history for ${ingredient.name}`}>
      <div className="dossier-panel__head">
        <div>
          <div className="dossier-header__eyebrow">INGREDIENT DOSSIER · REVISION v{ingredient.version}</div>
          <h3>{ingredient.name}</h3>
        </div>
        <span className={`status-pill status-pill--${ingredient.status.toLowerCase()}`}>
          {ingredient.status.replaceAll("_", " ")}
        </span>
      </div>

      <div className="dossier-panel__grid">
        <div className="dossier-panel__item">
          <span>Brand</span>
          <strong>{ingredient.brand ?? "Not specified"}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Supplier</span>
          <strong>{ingredient.supplierName ?? "Not specified"}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Supplier reference</span>
          <strong>{ingredient.supplierReference ?? "Not specified"}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Recorded</span>
          <strong>{formatDateTime(ingredient.createdAt)}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Verified by</span>
          <strong>{ingredient.verifiedBy ?? "Pending verification"}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Verified at</span>
          <strong>{formatDateTime(ingredient.verifiedAt)}</strong>
        </div>
      </div>

      {ingredient.composition && (
        <div className="dossier-panel__section">
          <h4>Composition / supplier declaration</h4>
          <p className="calc-disclaimer">{ingredient.composition}</p>
        </div>
      )}

      <div className="dossier-panel__section">
        <h4>14 regulated allergen assertions</h4>
        <div className="assertion-list">
          {ALLERGENS.map(allergen => {
            const assertion = assertionById.get(allergen.id);
            const state = assertion?.state ?? "UNKNOWN";
            return (
              <div className="assertion-row" key={allergen.id}>
                <div>
                  <strong>{allergen.label}</strong>
                  {(assertion?.sourceId || assertion?.evidenceScope) && (
                    <div className="history-item__meta">
                      {[assertion.sourceId, assertion.evidenceScope].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </div>
                <span className={`allergen-state allergen-state--${state.toLowerCase()}`}>
                  {stateGlyphs[state] ?? "•"} {state.replaceAll("_", " ")}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="dossier-panel__section">
        <h4>Revision history ({orderedRevisions.length})</h4>
        <div className="history-list">
          {orderedRevisions.map(rev => (
            <div className="history-item" key={rev.id}>
              <div className="history-item__head">
                <strong>Version {rev.version} · {rev.name}</strong>
                <span className={`status-pill status-pill--${rev.status.toLowerCase()}`}>
                  {rev.status.replaceAll("_", " ")}
                </span>
              </div>
              <div className="history-item__meta">
                Recorded {formatDateTime(rev.createdAt)}
                {rev.verifiedBy ? ` · Verified by ${rev.verifiedBy}` : ""}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function RecipeRecordDetails({
  recipe,
  revisions,
  ingredients
}: {
  recipe: RecipeRevision;
  revisions: readonly RecipeRevision[];
  ingredients: readonly IngredientRevision[];
}) {
  const orderedRevisions = [...revisions].sort((a, b) => b.version - a.version);
  const ingredientById = new Map(ingredients.map(item => [item.id, item]));
  const revisionById = new Map(revisions.map(item => [item.id, item]));

  return (
    <section className="dossier-panel" aria-label={`Details and history for ${recipe.name}`}>
      <div className="dossier-panel__head">
        <div>
          <div className="dossier-header__eyebrow">RECIPE DOSSIER · REVISION v{recipe.version}</div>
          <h3>{recipe.name}</h3>
        </div>
        <span className={`status-pill status-pill--${recipe.status.toLowerCase()}`}>
          {recipe.status.replaceAll("_", " ")}
        </span>
      </div>

      <div className="dossier-panel__grid">
        <div className="dossier-panel__item">
          <span>Calculation engine</span>
          <strong>v{recipe.calculationVersion}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Recorded</span>
          <strong>{formatDateTime(recipe.createdAt)}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Approved by</span>
          <strong>{recipe.approvedBy ?? "Not approved"}</strong>
        </div>
        <div className="dossier-panel__item">
          <span>Approved at</span>
          <strong>{formatDateTime(recipe.approvedAt)}</strong>
        </div>
      </div>

      <div className="dossier-panel__section">
        <h4>Component lines ({recipe.lines.length})</h4>
        <div className="history-list">
          {recipe.lines.map((line, index) => {
            if (line.kind === "INGREDIENT") {
              const ing = ingredientById.get(line.ingredientRevisionId);
              return (
                <div className="assertion-row" key={`${line.ingredientRevisionId}-${index}`}>
                  <span>
                    <strong>{ing ? `${ing.name} (v${ing.version})` : `Ingredient ${line.ingredientRevisionId.slice(0, 8)}`}</strong>
                  </span>
                  <span className="ledger-table__mono">{line.quantity} {line.unit}</span>
                </div>
              );
            }
            const sub = revisionById.get(line.recipeRevisionId);
            return (
              <div className="assertion-row" key={`${line.recipeRevisionId}-${index}`}>
                <span>
                  <strong>{sub ? `${sub.name} (v${sub.version})` : `Sub-recipe ${line.recipeRevisionId.slice(0, 8)}`}</strong>
                </span>
                <span className="ledger-table__mono">{line.quantity} {line.unit}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="dossier-panel__section">
        <h4>Revision history ({orderedRevisions.length})</h4>
        <div className="history-list">
          {orderedRevisions.map(rev => (
            <div className="history-item" key={rev.id}>
              <div className="history-item__head">
                <strong>Version {rev.version} · {rev.name}</strong>
                <span className={`status-pill status-pill--${rev.status.toLowerCase()}`}>
                  {rev.status.replaceAll("_", " ")}
                </span>
              </div>
              <div className="history-item__meta">
                Recorded {formatDateTime(rev.createdAt)}
                {rev.approvedBy ? ` · Approved by ${rev.approvedBy}` : ""}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
