import { useState } from "react";
import { RecipeAllergenResults } from "../recipes/RecipeAllergenResults";
import { ALLERGENS } from "../../domain/allergens/catalog";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";

function allergenStateClass(state: string) {
  const classes: Record<string, string> = {
    UNKNOWN: "allergen-state--unknown",
    CONTAINS: "allergen-state--contains",
    MAY_CONTAIN: "allergen-state--may-contain",
    ABSENT_VERIFIED: "allergen-state--absent-verified"
  };
  return "allergen-state " + (classes[state] ?? "allergen-state--unknown");
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function History<T extends { id: string; version: number; status: string; createdAt: string }>({ rows, selected, onSelect }: {
  rows: readonly T[]; selected: string; onSelect: (id: string) => void;
}) {
  const latest = Math.max(...rows.map(row => row.version));
  return <ol className="revision-history">{[...rows].sort((a,b) => b.version-a.version).map(row => <li className={row.id === selected ? "revision-history__item revision-history__item--selected" : "revision-history__item"} key={row.id}>
    <button type="button" className="revision-history__select" aria-pressed={row.id === selected} onClick={() => onSelect(row.id)}>v{row.version}</button>
    <span className="revision-history__status">{row.status.replaceAll("_"," ")}</span><time dateTime={row.createdAt}>{dateLabel(row.createdAt)}</time>
    {row.version === latest && <span className="revision-history__current">Latest</span>}
  </li>)}</ol>;
}

export function IngredientRecordDetails({ ingredient, revisions }: { ingredient: IngredientRevision; revisions: readonly IngredientRevision[] }) {
  const history = revisions.filter(row => row.ingredientId === ingredient.ingredientId);
  const [selectedId, setSelectedId] = useState(ingredient.id);
  const item = history.find(row => row.id === selectedId) ?? ingredient;
  return <section className="record-details" aria-label={"Details for " + item.name + " version " + item.version}>
    <div className="record-details__heading"><div><div className="eyebrow">INGREDIENT REVISION · v{item.version}</div><h3>{item.name}</h3></div><span className="status-pill status-pill--neutral">{item.status.replaceAll("_"," ")}</span></div>
    <div className="record-details__grid">
      <div><span>Stable ingredient ID</span><code>{item.ingredientId}</code></div><div><span>Revision ID</span><code>{item.id}</code></div>
      <div><span>Brand</span><strong>{item.brand || "Not specified"}</strong></div><div><span>Supplier</span><strong>{item.supplierName || "Not specified"}</strong></div>
      <div><span>Supplier reference</span><strong>{item.supplierReference || "Not specified"}</strong></div><div><span>Created</span><strong>{dateLabel(item.createdAt)}</strong></div>
    </div>
    <div className="record-details__section"><h4>Composition / ingredient declaration</h4><p className="record-details__prose">{item.composition || "No composition declaration recorded."}</p></div>
    <div className="record-details__section"><h4>Allergen assertions · {item.assertions.length} / 14</h4><div className="record-details__assertions">
      {item.assertions.map(assertion => <div className="record-details__assertion" key={assertion.allergenId}><strong>{ALLERGENS.find(allergen => allergen.id === assertion.allergenId)?.label ?? assertion.allergenId}</strong><span className={allergenStateClass(assertion.state)}>{assertion.state.replaceAll("_"," ")}</span><small>{assertion.sourceId ? "Evidence source: " + assertion.sourceId : "No evidence source recorded"}{assertion.evidenceScope ? " · Scope: " + assertion.evidenceScope : ""}</small></div>)}
    </div></div>
    <div className="record-details__section"><h4>Revision history · {history.length} version(s)</h4><History rows={history} selected={item.id} onSelect={setSelectedId} /></div>
    <p className="record-details__note">Select a version above to inspect its exact stored data. Historical revisions are read-only; evidence and status belong to the selected revision.</p>
  </section>;
}

export function RecipeRecordDetails({ recipe, revisions, ingredients }: { recipe: RecipeRevision; revisions: readonly RecipeRevision[]; ingredients: readonly IngredientRevision[] }) {
  const history = revisions.filter(row => row.recipeId === recipe.recipeId);
  const [selectedId, setSelectedId] = useState(recipe.id);
  const item = history.find(row => row.id === selectedId) ?? recipe;
  const ingredientById = new Map(ingredients.map(row => [row.id,row]));
  const recipeById = new Map(revisions.map(row => [row.id,row]));
  return <section className="record-details" aria-label={"Details for " + item.name + " version " + item.version}>
    <div className="record-details__heading"><div><div className="eyebrow">RECIPE REVISION · v{item.version}</div><h3>{item.name}</h3></div><span className="status-pill status-pill--neutral">{item.status.replaceAll("_"," ")}</span></div>
    <div className="record-details__grid">
      <div><span>Stable recipe ID</span><code>{item.recipeId}</code></div><div><span>Revision ID</span><code>{item.id}</code></div>
      <div><span>Created</span><strong>{dateLabel(item.createdAt)}</strong></div><div><span>Calculation engine</span><strong>v{item.calculationVersion}</strong></div>
    </div>
    <div className="record-details__section"><h4>Exact composition · {item.lines.length} component(s)</h4>
      <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Component</th><th>Exact revision ID</th><th>Quantity</th><th>Unit</th><th>Status</th></tr></thead><tbody>
        {item.lines.map((line,index) => {
          const ingredient = line.kind === "INGREDIENT" ? ingredientById.get(line.ingredientRevisionId) : undefined;
          const subRecipe = line.kind === "SUB_RECIPE" ? recipeById.get(line.recipeRevisionId) : undefined;
          const revisionId = line.kind === "INGREDIENT" ? line.ingredientRevisionId : line.recipeRevisionId;
          const resolved = line.kind === "INGREDIENT" ? ingredient : subRecipe;
          return <tr key={line.kind + "-" + revisionId + "-" + index}><td>{line.kind === "INGREDIENT" ? ingredient?.name ?? "Unresolved ingredient" : subRecipe?.name ?? "Unresolved sub-recipe"}</td><td><code>{revisionId}</code>{resolved && <div className="record-subtitle">v{resolved.version}</div>}</td><td>{line.quantity}</td><td>{line.unit}</td><td>{resolved ? resolved.status.replaceAll("_"," ") : "UNRESOLVED"}</td></tr>;
        })}
      </tbody></table></div>
      <p className="record-details__note">Components resolve only by their stored revision IDs. A newer revision is never substituted for a missing historical reference.</p>
    </div>
    <div className="record-details__section"><h4>Calculated allergen profile</h4><RecipeAllergenResults recipe={item} ingredients={ingredients} /></div>
    <div className="record-details__section"><h4>Revision history · {history.length} version(s)</h4><History rows={history} selected={item.id} onSelect={setSelectedId} /></div>
    <p className="record-details__note">Select a version above to inspect its stored composition and calculation snapshot. This view is read-only and does not recalculate or approve the recipe.</p>
  </section>;
}
