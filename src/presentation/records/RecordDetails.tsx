import { RecipeAllergenResults } from "../recipes/RecipeAllergenResults";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function HistoryList<T extends { id: string; version: number; status: string; createdAt: string }>({
  revisions,
  selectedId
}: {
  revisions: readonly T[];
  selectedId: string;
}) {
  return <ol className="revision-history">
    {[...revisions].sort((a, b) => b.version - a.version).map(revision => (
      <li className={revision.id === selectedId ? "revision-history__item revision-history__item--selected" : "revision-history__item"} key={revision.id}>
        <span className="revision-history__version">v{revision.version}</span>
        <span className="revision-history__status">{revision.status.replaceAll("_", " ")}</span>
        <time dateTime={revision.createdAt}>{formatDate(revision.createdAt)}</time>
        {revision.id === selectedId && <span className="revision-history__current">Selected</span>}
      </li>
    ))}
  </ol>;
}

export function IngredientRecordDetails({ ingredient, revisions }: {
  ingredient: IngredientRevision;
  revisions: readonly IngredientRevision[];
}) {
  const history = revisions.filter(item => item.ingredientId === ingredient.ingredientId);
  return <section className="record-details" aria-label={`Details for ${ingredient.name} version ${ingredient.version}`}>
    <div className="record-details__heading">
      <div><div className="eyebrow">INGREDIENT REVISION · v{ingredient.version}</div><h3>{ingredient.name}</h3></div>
      <span className="status-pill status-pill--neutral">{ingredient.status.replaceAll("_", " ")}</span>
    </div>
    <div className="record-details__grid">
      <div><span>Stable ingredient ID</span><code>{ingredient.ingredientId}</code></div>
      <div><span>Revision ID</span><code>{ingredient.id}</code></div>
      <div><span>Brand</span><strong>{ingredient.brand || "Not specified"}</strong></div>
      <div><span>Supplier</span><strong>{ingredient.supplierName || "Not specified"}</strong></div>
      <div><span>Supplier reference</span><strong>{ingredient.supplierReference || "Not specified"}</strong></div>
      <div><span>Created</span><strong>{formatDate(ingredient.createdAt)}</strong></div>
    </div>
    <div className="record-details__section"><h4>Composition / ingredient declaration</h4><p className="record-details__prose">{ingredient.composition || "No composition declaration recorded."}</p></div>
    <div className="record-details__section">
      <h4>Allergen assertions · {ingredient.assertions.length} / 14</h4>
      <div className="record-details__assertions">
        {ingredient.assertions.map(assertion => <div className="record-details__assertion" key={assertion.allergenId}>
          <strong>{assertion.allergenId.replaceAll("_", " ")}</strong>
          <span>{assertion.state.replaceAll("_", " ")}</span>
          <small>{assertion.sourceId ? `Evidence: ${assertion.sourceId}` : "No evidence source recorded"}{assertion.evidenceScope ? ` · Scope: ${assertion.evidenceScope}` : ""}</small>
        </div>)}
      </div>
    </div>
    <div className="record-details__section"><h4>Revision history · {history.length} version(s)</h4><HistoryList revisions={history} selectedId={ingredient.id} /></div>
    <p className="record-details__note">Historical revisions are read-only. Verification evidence and status shown here belong to this exact revision.</p>
  </section>;
}

export function RecipeRecordDetails({ recipe, revisions, ingredients }: {
  recipe: RecipeRevision;
  revisions: readonly RecipeRevision[];
  ingredients: readonly IngredientRevision[];
}) {
  const history = revisions.filter(item => item.recipeId === recipe.recipeId);
  const ingredientByRevision = new Map(ingredients.map(item => [item.id, item]));
  const recipeByRevision = new Map(revisions.map(item => [item.id, item]));
  return <section className="record-details" aria-label={`Details for ${recipe.name} version ${recipe.version}`}>
    <div className="record-details__heading">
      <div><div className="eyebrow">RECIPE REVISION · v{recipe.version}</div><h3>{recipe.name}</h3></div>
      <span className="status-pill status-pill--neutral">{recipe.status.replaceAll("_", " ")}</span>
    </div>
    <div className="record-details__grid">
      <div><span>Stable recipe ID</span><code>{recipe.recipeId}</code></div>
      <div><span>Revision ID</span><code>{recipe.id}</code></div>
      <div><span>Created</span><strong>{formatDate(recipe.createdAt)}</strong></div>
      <div><span>Calculation engine</span><strong>v{recipe.calculationVersion}</strong></div>
    </div>
    <div className="record-details__section">
      <h4>Exact composition · {recipe.lines.length} component(s)</h4>
      <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Component</th><th>Exact revision</th><th>Quantity</th><th>Unit</th><th>Status</th></tr></thead><tbody>
        {recipe.lines.map((line, index) => {
          const ingredient = line.kind === "INGREDIENT" ? ingredientByRevision.get(line.ingredientRevisionId) : undefined;
          const subRecipe = line.kind === "SUB_RECIPE" ? recipeByRevision.get(line.recipeRevisionId) : undefined;
          const missingId = line.kind === "INGREDIENT" ? line.ingredientRevisionId : line.recipeRevisionId;
          const resolved = line.kind === "INGREDIENT" ? ingredient : subRecipe;
          return <tr key={`${line.kind}-${missingId}-${index}`}>
            <td>{line.kind === "INGREDIENT" ? ingredient?.name ?? "Unresolved ingredient" : subRecipe?.name ?? "Unresolved sub-recipe"}</td>
            <td><code>{missingId}</code>{resolved && <div className="record-subtitle">v{resolved.version}</div>}</td>
            <td>{line.quantity}</td><td>{line.unit}</td><td>{resolved ? resolved.status.replaceAll("_", " ") : "UNRESOLVED"}</td>
          </tr>;
        })}
      </tbody></table></div>
      <p className="record-details__note">Each row resolves by its stored revision ID. A newer revision is never substituted for a missing historical reference.</p>
    </div>
    <div className="record-details__section"><h4>Calculated allergen profile</h4><RecipeAllergenResults recipe={recipe} ingredients={ingredients} /></div>
    <div className="record-details__section"><h4>Revision history · {history.length} version(s)</h4><HistoryList revisions={history} selectedId={recipe.id} /></div>
    <p className="record-details__note">This is a read-only historical view. Composition and calculation snapshots are shown as stored; opening this view does not recalculate or approve the recipe.</p>
  </section>;
}
