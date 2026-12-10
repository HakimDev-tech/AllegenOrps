import { useState, type FormEvent } from "react";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeLine, RecipeRevision } from "../../domain/recipes/recipe";
import { RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import { createRecipeRevision } from "../../application/recipes/create-use-cases";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";

type LineDraft =
  | { key: string; kind: "INGREDIENT"; ingredientRevisionId: string; quantity: string; unit: string }
  | { key: string; kind: "SUB_RECIPE"; recipeRevisionId: string; quantity: string; unit: string };

function toDraft(line: RecipeLine): LineDraft {
  return line.kind === "INGREDIENT"
    ? { key: crypto.randomUUID(), kind: "INGREDIENT", ingredientRevisionId: line.ingredientRevisionId, quantity: String(line.quantity), unit: line.unit }
    : { key: crypto.randomUUID(), kind: "SUB_RECIPE", recipeRevisionId: line.recipeRevisionId, quantity: String(line.quantity), unit: line.unit };
}

function emptyLine(kind: LineDraft["kind"] = "INGREDIENT"): LineDraft {
  return kind === "INGREDIENT"
    ? { key: crypto.randomUUID(), kind, ingredientRevisionId: "", quantity: "1", unit: "kg" }
    : { key: crypto.randomUUID(), kind, recipeRevisionId: "", quantity: "1", unit: "kg" };
}

export function RecipeRevisionForm({
  source,
  ingredients,
  recipes,
  ingredientRepository,
  recipeRepository,
  onSaved,
  onCancel
}: {
  source: RecipeRevision;
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  ingredientRepository: IngredientRepository;
  recipeRepository: RecipeRepository;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(source.name);
  const [lines, setLines] = useState<LineDraft[]>(() => source.lines.map(toDraft));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectableIngredients = ingredients.filter(
    item => (item.status !== "ARCHIVED" && item.status !== "REJECTED") ||
      source.lines.some(line => line.kind === "INGREDIENT" && line.ingredientRevisionId === item.id)
  );
  const approvedSubRecipes = recipes.filter(
    item => item.recipeId !== source.recipeId &&
      (item.status === "APPROVED" || source.lines.some(line => line.kind === "SUB_RECIPE" && line.recipeRevisionId === item.id))
  );

  function updateLine(key: string, patch: Record<string, string>) {
    setLines(current => current.map(line => (line.key === key ? ({ ...line, ...patch } as LineDraft) : line)));
  }

  function changeKind(key: string, kind: LineDraft["kind"]) {
    setLines(current => current.map(line => (line.key === key ? { ...emptyLine(kind), key } : line)));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    if (!name.trim()) {
      setError("Provide a recipe name.");
      return;
    }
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
    try {
      await createRecipeRevision(
        {
          revision: {
            id: crypto.randomUUID(),
            recipeId: source.recipeId,
            version: source.version + 1,
            name: name.trim(),
            lines: parsedLines,
            status: "DRAFT",
            calculatedAssertions: [],
            calculationVersion: RECIPE_CALCULATION_VERSION,
            previousRevisionId: source.id,
            createdAt: new Date().toISOString()
          },
          actorId: "local-operator",
          eventId: crypto.randomUUID()
        },
        { ingredients: ingredientRepository, recipes: recipeRepository }
      );
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save recipe revision.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-dossier" aria-labelledby="recipe-revision-form-title">
      <div className="form-dossier__head">
        <div>
          <div className="dossier-header__eyebrow">NEW RECIPE REVISION · VERSION {source.version + 1}</div>
          <h2 id="recipe-revision-form-title">Revise {source.name}</h2>
        </div>
        <button type="button" className="btn btn--quiet btn--sm" onClick={onCancel} disabled={saving}>Close</button>
      </div>
      <form onSubmit={submit}>
        <div className="notice notice--warning" style={{ marginBottom: "14px" }}>
          <strong>Immutable version history</strong>
          <span>Saving creates v{source.version + 1} as a DRAFT with no calculation snapshot. Previous revisions remain unchanged in history.</span>
        </div>
        <div className="form-grid">
          <label className="field field--wide">
            <span>Recipe name *</span>
            <input required maxLength={160} value={name} onChange={event => setName(event.target.value)} />
          </label>
        </div>
        <div className="form-subheading">
          <h3>Recipe composition</h3>
          <p>Update components, quantities, or units before recalculating allergens and submitting for human review.</p>
        </div>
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
                    <option value="SUB_RECIPE" disabled={approvedSubRecipes.length === 0}>Approved sub-recipe</option>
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
                    <span>Sub-recipe *</span>
                    <select required value={line.recipeRevisionId} onChange={event => updateLine(line.key, { recipeRevisionId: event.target.value })}>
                      <option value="">Select sub-recipe</option>
                      {approvedSubRecipes.map(item => (
                        <option value={item.id} key={item.id}>{item.name} · v{item.version}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="field"><span>Quantity *</span><input required type="number" min="0.000001" step="any" value={line.quantity} onChange={event => updateLine(line.key, { quantity: event.target.value })} /></label>
                <label className="field"><span>Unit *</span><input required maxLength={24} value={line.unit} onChange={event => updateLine(line.key, { unit: event.target.value })} /></label>
              </div>
            </div>
          ))}
        </div>
        <div className="recipe-line-actions" style={{ marginTop: "12px" }}>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setLines(current => [...current, emptyLine("INGREDIENT")])} disabled={selectableIngredients.length === 0 || saving}>+ Add ingredient</button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setLines(current => [...current, emptyLine("SUB_RECIPE")])} disabled={approvedSubRecipes.length === 0 || saving}>+ Add sub-recipe</button>
        </div>
        {error && <div className="notice notice--error" role="alert" style={{ marginTop: "12px" }}>{error}</div>}
        <div className="form-actions" style={{ marginTop: "14px" }}>
          <button type="button" className="btn btn--quiet" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Saving…" : `Save draft v${source.version + 1}`}</button>
        </div>
      </form>
    </section>
  );
}
