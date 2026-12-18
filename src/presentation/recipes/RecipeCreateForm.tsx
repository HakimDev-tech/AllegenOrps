import { getCurrentOperatorId } from "../../infrastructure/persistence/operator-session";
import { useState, type FormEvent } from "react";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision, RecipeLine } from "../../domain/recipes/recipe";
import { RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import { createRecipeRevision } from "../../application/recipes/create-use-cases";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";

type LineDraft =
  | { key: string; kind: "INGREDIENT"; ingredientRevisionId: string; quantity: string; unit: string }
  | { key: string; kind: "SUB_RECIPE"; recipeRevisionId: string; quantity: string; unit: string };

function newLine(kind: LineDraft["kind"] = "INGREDIENT"): LineDraft {
  return kind === "INGREDIENT"
    ? { key: crypto.randomUUID(), kind, ingredientRevisionId: "", quantity: "1", unit: "kg" }
    : { key: crypto.randomUUID(), kind, recipeRevisionId: "", quantity: "1", unit: "kg" };
}

export function RecipeCreateForm({
  ingredients,
  recipes,
  ingredientRepository,
  recipeRepository,
  onCreated,
  onCancel
}: {
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  ingredientRepository: IngredientRepository;
  recipeRepository: RecipeRepository;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const selectableIngredients = ingredients.filter(item => item.status !== "ARCHIVED" && item.status !== "REJECTED");
  const [lines, setLines] = useState<LineDraft[]>(() =>
    selectableIngredients.length ? [newLine("INGREDIENT")] : recipes.some(item => item.status === "APPROVED") ? [newLine("SUB_RECIPE")] : []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const approvedRecipes = recipes.filter(item => item.status === "APPROVED");
  const canAddIngredient = selectableIngredients.length > 0;
  const canAddSubRecipe = approvedRecipes.length > 0;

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
      setError("Add at least one ingredient or approved sub-recipe.");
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
    const now = new Date().toISOString();
    try {
      await createRecipeRevision({
        revision: {
          id: crypto.randomUUID(),
          recipeId: crypto.randomUUID(),
          version: 1,
          name: name.trim(),
          lines: parsedLines,
          status: "DRAFT",
          calculatedAssertions: [],
          calculationVersion: RECIPE_CALCULATION_VERSION,
          createdAt: now
        },
        actorId: getCurrentOperatorId(),
        eventId: crypto.randomUUID()
      }, { ingredients: ingredientRepository, recipes: recipeRepository });
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Recipe could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-dossier" aria-labelledby="recipe-form-title">
      <div className="form-dossier__head">
        <div>
          <div className="dossier-header__eyebrow">NEW RECIPE RECORD · VERSION 1</div>
          <h2 id="recipe-form-title">Create recipe</h2>
        </div>
        <button type="button" className="btn btn--quiet btn--sm" onClick={onCancel} disabled={saving}>Close</button>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field field--wide"><span>Recipe name *</span><input required maxLength={160} value={name} onChange={event => setName(event.target.value)} /></label>
        </div>

        <div className="form-subheading">
          <h3>Recipe composition</h3>
          <p>Add exact ingredient revisions and approved sub-recipes. Quantities and units are recorded as supplied; no automatic unit conversion is performed.</p>
        </div>

        {lines.length === 0 && (
          <div className="notice notice--warning" style={{ marginTop: "10px" }}>
            No selectable components yet. Add and record an ingredient first, or approve a recipe before using it as a sub-recipe.
          </div>
        )}

        <div className="recipe-line-list" style={{ marginTop: "12px" }}>
          {lines.map((line, index) => (
            <div className="recipe-line-card" key={line.key}>
              <div className="recipe-line-card__head">
                <strong>Component {index + 1}</strong>
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => setLines(current => current.filter(item => item.key !== line.key))}
                  disabled={saving}
                >
                  Remove
                </button>
              </div>
              <div className="recipe-line-card__grid">
                <label className="field">
                  <span>Component type</span>
                  <select value={line.kind} onChange={event => changeKind(line.key, event.target.value as LineDraft["kind"])}>
                    <option value="INGREDIENT">Ingredient</option>
                    <option value="SUB_RECIPE" disabled={!canAddSubRecipe}>Approved sub-recipe</option>
                  </select>
                </label>

                {line.kind === "INGREDIENT" ? (
                  <label className="field">
                    <span>Ingredient revision *</span>
                    <select required value={line.ingredientRevisionId} onChange={event => updateLine(line.key, { ingredientRevisionId: event.target.value })}>
                      <option value="">Select ingredient</option>
                      {selectableIngredients.map(item => (
                        <option value={item.id} key={item.id}>{item.name} · v{item.version} · {item.status.replaceAll("_", " ")}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="field">
                    <span>Approved sub-recipe *</span>
                    <select required value={line.recipeRevisionId} onChange={event => updateLine(line.key, { recipeRevisionId: event.target.value })}>
                      <option value="">Select sub-recipe</option>
                      {approvedRecipes.map(item => (
                        <option value={item.id} key={item.id}>{item.name} · v{item.version}</option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="field"><span>Quantity *</span><input required type="number" min="0.000001" step="any" value={line.quantity} onChange={event => updateLine(line.key, { quantity: event.target.value })} /></label>
                <label className="field"><span>Unit *</span><input required maxLength={24} value={line.unit} onChange={event => updateLine(line.key, { unit: event.target.value })} placeholder="kg, g, L, each…" /></label>
              </div>
            </div>
          ))}
        </div>

        <div className="recipe-line-actions" style={{ marginTop: "12px" }}>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setLines(current => [...current, newLine("INGREDIENT")])} disabled={!canAddIngredient || saving}>+ Add ingredient</button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setLines(current => [...current, newLine("SUB_RECIPE")])} disabled={!canAddSubRecipe || saving}>+ Add approved sub-recipe</button>
        </div>

        <p className="form-hint" style={{ marginTop: "10px" }}>
          A new recipe starts as DRAFT. Saving it does not calculate allergens, verify ingredients or approve the recipe. Those remain separate controlled workflow actions.
        </p>

        {error && <div className="notice notice--error" role="alert" style={{ marginTop: "12px" }}>{error}</div>}

        <div className="form-actions" style={{ marginTop: "14px" }}>
          <button type="button" className="btn btn--quiet" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving || (!canAddIngredient && !canAddSubRecipe)}>
            {saving ? "Saving…" : "Create draft recipe"}
          </button>
        </div>
      </form>
    </section>
  );
}
