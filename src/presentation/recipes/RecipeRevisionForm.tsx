import { useState, type FormEvent } from "react";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision, RecipeLine } from "../../domain/recipes/recipe";
import { reviseRecipeRevision } from "../../application/recipes/create-use-cases";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";

type LineDraft =
  | { key: string; kind: "INGREDIENT"; ingredientRevisionId: string; quantity: string; unit: string }
  | { key: string; kind: "SUB_RECIPE"; recipeRevisionId: string; quantity: string; unit: string };

function newLine(kind: LineDraft["kind"] = "INGREDIENT"): LineDraft {
  return kind === "INGREDIENT"
    ? { key: crypto.randomUUID(), kind, ingredientRevisionId: "", quantity: "1", unit: "kg" }
    : { key: crypto.randomUUID(), kind, recipeRevisionId: "", quantity: "1", unit: "kg" };
}

export function RecipeRevisionForm({ actorId, source, ingredients, recipes, ingredientRepository, recipeRepository, onSaved, onCancel }: {
  actorId: string;
  source: RecipeRevision;
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  ingredientRepository: IngredientRepository;
  recipeRepository: RecipeRepository;
  onSaved: (revision: RecipeRevision) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(source.name);
  const [lines, setLines] = useState<LineDraft[]>(() => source.lines.map(line => ({
    key: crypto.randomUUID(),
    kind: line.kind,
    ...(line.kind === "INGREDIENT"
      ? { ingredientRevisionId: line.ingredientRevisionId }
      : { recipeRevisionId: line.recipeRevisionId }),
    quantity: String(line.quantity),
    unit: line.unit
  } as LineDraft)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectableIngredients = ingredients.filter(item => item.status !== "ARCHIVED" && item.status !== "REJECTED");
  const approvedRecipes = recipes.filter(item => item.status === "APPROVED" && item.recipeId !== source.recipeId);

  function updateLine(key: string, patch: Record<string, string>) {
    setLines(current => current.map(line => line.key === key ? { ...line, ...patch } as LineDraft : line));
  }

  function changeKind(key: string, kind: LineDraft["kind"]) {
    setLines(current => current.map(line => line.key === key ? { ...newLine(kind), key } : line));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    if (!lines.length) {
      setError("A recipe must contain at least one ingredient or approved sub-recipe.");
      return;
    }
    const parsedLines: RecipeLine[] = [];
    for (const line of lines) {
      const quantity = Number(line.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0 || !line.unit.trim()) {
        setError("Every component needs a positive quantity and a unit.");
        return;
      }
      if (line.kind === "INGREDIENT") {
        if (!line.ingredientRevisionId) {
          setError("Select an ingredient for every ingredient component.");
          return;
        }
        parsedLines.push({ kind: "INGREDIENT", ingredientRevisionId: line.ingredientRevisionId, quantity, unit: line.unit.trim() });
      } else {
        if (!line.recipeRevisionId) {
          setError("Select a sub-recipe for every sub-recipe component.");
          return;
        }
        parsedLines.push({ kind: "SUB_RECIPE", recipeRevisionId: line.recipeRevisionId, quantity, unit: line.unit.trim() });
      }
    }

    setSaving(true);
    try {
      const revision = await reviseRecipeRevision({
        sourceRevisionId: source.id,
        newRevisionId: crypto.randomUUID(),
        name: name.trim(),
        lines: parsedLines,
        actorId: actorId,
        eventId: crypto.randomUUID(),
        createdAt: new Date().toISOString()
      }, { ingredients: ingredientRepository, recipes: recipeRepository });
      onSaved(revision);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The recipe revision could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="form-panel" aria-labelledby="recipe-revision-title">
    <div className="form-panel__heading">
      <div><div className="eyebrow">NEW REVISION · V{source.version + 1}</div><h2 id="recipe-revision-title">Revise {source.name}</h2>
        <p className="form-hint">The source revision remains unchanged. This revision starts as DRAFT with no allergen calculation and requires a new review.</p></div>
      <button type="button" className="button button--quiet" onClick={onCancel} disabled={saving}>Close</button>
    </div>
    <form onSubmit={submit}>
      <div className="form-grid">
        <label className="field field--wide"><span>Recipe name *</span><input required maxLength={160} value={name} onChange={event => setName(event.target.value)} /></label>
      </div>
      <div className="form-subheading"><div><h3>Recipe composition</h3><p>Choose current ingredient revisions and approved sub-recipes. Quantities and units are recorded as supplied; no automatic unit conversion is performed.</p></div></div>
      <div className="recipe-line-list">
        {lines.map((line, index) => <div className="recipe-line" key={line.key}>
          <div className="recipe-line__top"><strong>Component {index + 1}</strong><button type="button" className="button button--quiet" onClick={() => setLines(current => current.filter(item => item.key !== line.key))} disabled={saving}>Remove</button></div>
          <div className="recipe-line__fields">
            <label className="field"><span>Component type</span><select value={line.kind} onChange={event => changeKind(line.key, event.target.value as LineDraft["kind"])}>
              <option value="INGREDIENT">Ingredient</option><option value="SUB_RECIPE" disabled={!approvedRecipes.length}>Approved sub-recipe</option>
            </select></label>
            {line.kind === "INGREDIENT" ? <label className="field"><span>Ingredient revision *</span><select required value={line.ingredientRevisionId} onChange={event => updateLine(line.key, { ingredientRevisionId: event.target.value })}>
              <option value="">Select ingredient</option>{selectableIngredients.map(item => <option value={item.id} key={item.id}>{item.name} · v{item.version} · {item.status.replaceAll("_", " ")}</option>)}
            </select></label> : <label className="field"><span>Approved sub-recipe *</span><select required value={line.recipeRevisionId} onChange={event => updateLine(line.key, { recipeRevisionId: event.target.value })}>
              <option value="">Select sub-recipe</option>{approvedRecipes.map(item => <option value={item.id} key={item.id}>{item.name} · v{item.version}</option>)}
            </select></label>}
            <label className="field"><span>Quantity *</span><input required type="number" min="0.000001" step="any" value={line.quantity} onChange={event => updateLine(line.key, { quantity: event.target.value })} /></label>
            <label className="field"><span>Unit *</span><input required maxLength={24} value={line.unit} onChange={event => updateLine(line.key, { unit: event.target.value })} placeholder="kg, g, L, each…" /></label>
          </div>
        </div>)}
      </div>
      <div className="recipe-line-actions">
        <button type="button" className="button button--quiet" onClick={() => setLines(current => [...current, newLine("INGREDIENT")])} disabled={!selectableIngredients.length || saving}>＋ Add ingredient</button>
        <button type="button" className="button button--quiet" onClick={() => setLines(current => [...current, newLine("SUB_RECIPE")])} disabled={!approvedRecipes.length || saving}>＋ Add approved sub-recipe</button>
      </div>
      <div className="notice notice--warning"><strong>Calculation and approval reset</strong><span>Saving this revision does not copy the previous allergen calculation or approval. Recalculate its allergen profile and submit it for human review separately.</span></div>
      {error && <div className="notice notice--error" role="alert">{error}</div>}
      <div className="form-actions"><button type="button" className="button button--quiet" onClick={onCancel} disabled={saving}>Cancel</button><button type="submit" className="button button--primary" disabled={saving || !selectableIngredients.length && !approvedRecipes.length}>{saving ? "Saving revision…" : "Create new recipe revision"}</button></div>
    </form>
  </section>;
}
