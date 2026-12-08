import { useState } from "react";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { ALLERGENS } from "../../domain/allergens/catalog";
import { verifyIngredient, rejectIngredient } from "../../application/ingredients/review-use-cases";
import { approveRecipe, rejectRecipe } from "../../application/recipes/review-use-cases";
import { RecipeAllergenResults } from "../recipes/RecipeAllergenResults";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";

type ReviewTarget = { kind: "ingredient" | "recipe"; id: string };

export function ReviewQueue({ ingredients, recipes, allIngredients, ingredientRepository, recipeRepository, onChanged }: {
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  allIngredients: IngredientRevision[];
  ingredientRepository: IngredientRepository;
  recipeRepository: RecipeRepository;
  onChanged: () => void;
}) {
  const [expandedIngredientId, setExpandedIngredientId] = useState<string | null>(null);
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);
  const [reasonTarget, setReasonTarget] = useState<ReviewTarget | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyTarget, setBusyTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function runAction(kind: ReviewTarget["kind"], id: string, action: "verify" | "approve" | "reject") {
    const key = kind + ":" + id;
    if (busyTarget) return;
    setBusyTarget(key);
    setError(null);
    setNotice(null);
    const actor = { reviewerId: "local-operator", reviewedAt: new Date().toISOString() };
    try {
      if (kind === "ingredient") {
        if (action === "verify") await verifyIngredient({ revisionId: id, actor, eventId: crypto.randomUUID() }, { ingredients: ingredientRepository });
        else await rejectIngredient({ revisionId: id, actor, eventId: crypto.randomUUID(), reason: reasons[key] ?? "" }, { ingredients: ingredientRepository });
      } else {
        if (action === "approve") await approveRecipe({ revisionId: id, actor, eventId: crypto.randomUUID() }, { ingredients: ingredientRepository, recipes: recipeRepository });
        else await rejectRecipe({ revisionId: id, actor, eventId: crypto.randomUUID(), reason: reasons[key] ?? "" }, { ingredients: ingredientRepository, recipes: recipeRepository });
      }
      setReasonTarget(null);
      setReasons(current => ({ ...current, [key]: "" }));
      setNotice(kind === "ingredient" ? (action === "verify" ? "Ingredient revision verified." : "Ingredient revision rejected.") : (action === "approve" ? "Recipe revision approved." : "Recipe revision rejected."));
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The review action could not be completed.");
    } finally {
      setBusyTarget(null);
    }
  }

  function reasonForm(kind: ReviewTarget["kind"], id: string) {
    const key = kind + ":" + id;
    return reasonTarget?.kind === kind && reasonTarget.id === id ? <div className="review-reason">
      <label className="field"><span>Rejection reason (required)</span><textarea rows={3} maxLength={2000} value={reasons[key] ?? ""} onChange={event => setReasons(current => ({ ...current, [key]: event.target.value }))} /></label>
      <div className="review-actions"><button type="button" className="button button--quiet" onClick={() => setReasonTarget(null)} disabled={busyTarget === key}>Cancel</button><button type="button" className="button button--danger" onClick={() => void runAction(kind, id, "reject")} disabled={busyTarget !== null || !(reasons[key] ?? "").trim()}>{busyTarget === key ? "Rejecting…" : "Confirm rejection"}</button></div>
    </div> : null;
  }

  return <>
    {error && <div className="notice notice--error" role="alert"><strong>Review action failed.</strong><span>{error}</span></div>}
    {notice && <div className="notice notice--success" role="status">{notice}</div>}
    <div className="notice notice--warning"><strong>Human review is mandatory.</strong><span>Verification and approval are explicit decisions. The interface does not infer or certify food safety.</span></div>
    <section className="content-section">
      <div className="section-heading"><div><div className="eyebrow">INGREDIENTS</div><h2>Awaiting verification</h2></div><span className="section-count">{ingredients.length}</span></div>
      {ingredients.length === 0 ? <div className="compact-empty">No ingredient verification pending.</div> : <div className="review-card-list">{ingredients.map(item => {
        const key = "ingredient:" + item.id;
        const expanded = expandedIngredientId === item.id;
        const complete = item.assertions.length === 14 && ALLERGENS.every(allergen => item.assertions.some(assertion => assertion.allergenId === allergen.id));
        const evidenceComplete = complete && item.assertions.every(assertion => Boolean(assertion.sourceId?.trim() && assertion.evidenceScope?.trim()));
        return <article className="review-card" key={item.id}>
          <div className="review-card__header"><div><div className="record-name">{item.name}</div><div className="record-subtitle">{item.supplierName || "Supplier not specified"} · v{item.version}</div></div><span className="status-pill status-pill--warning">{item.status.replaceAll("_", " ")}</span></div>
          <div className="review-card__meta"><span>{item.assertions.length}/14 allergen assertions</span><span>{evidenceComplete ? "Evidence fields complete" : "Evidence incomplete"}</span></div>
          <div className="review-actions"><button type="button" className="button button--quiet" onClick={() => setExpandedIngredientId(expanded ? null : item.id)} aria-expanded={expanded}>{expanded ? "Hide evidence" : "Review evidence"}</button><button type="button" className="button button--primary" onClick={() => void runAction("ingredient", item.id, "verify")} disabled={busyTarget !== null || !evidenceComplete}>{busyTarget === key ? "Verifying…" : "Verify ingredient"}</button><button type="button" className="button button--quiet" onClick={() => setReasonTarget({ kind: "ingredient", id: item.id })} disabled={busyTarget !== null}>Reject</button></div>
          {expanded && <div className="review-evidence"><div className="review-evidence__grid">{ALLERGENS.map(allergen => {
            const assertion = item.assertions.find(entry => entry.allergenId === allergen.id);
            return <div className="review-evidence__item" key={allergen.id}><strong>{allergen.label}</strong><span>{assertion?.state.replaceAll("_", " ") ?? "MISSING ASSERTION"}</span><small>Source: {assertion?.sourceId || "Not provided"}</small><small>Scope: {assertion?.evidenceScope || "Not provided"}</small></div>;
          })}</div><p className="form-hint">Verification records the reviewer and timestamp for all 14 assertions. It does not independently validate the supplier document.</p></div>}
          {reasonForm("ingredient", item.id)}
        </article>;
      })}</div>}
    </section>
    <section className="content-section">
      <div className="section-heading"><div><div className="eyebrow">RECIPES</div><h2>Awaiting approval</h2></div><span className="section-count">{recipes.length}</span></div>
      {recipes.length === 0 ? <div className="compact-empty">No recipe approval pending.</div> : <div className="review-card-list">{recipes.map(item => {
        const key = "recipe:" + item.id;
        const expanded = expandedRecipeId === item.id;
        return <article className="review-card" key={item.id}>
          <div className="review-card__header"><div><div className="record-name">{item.name}</div><div className="record-subtitle">{item.lines.length} components · v{item.version}</div></div><span className="status-pill status-pill--warning">REVIEW REQUIRED</span></div>
          <div className="review-actions"><button type="button" className="button button--quiet" onClick={() => setExpandedRecipeId(expanded ? null : item.id)} aria-expanded={expanded}>{expanded ? "Hide calculation" : "Inspect calculation"}</button><button type="button" className="button button--primary" onClick={() => void runAction("recipe", item.id, "approve")} disabled={busyTarget !== null}>{busyTarget === key ? "Approving…" : "Approve recipe"}</button><button type="button" className="button button--quiet" onClick={() => setReasonTarget({ kind: "recipe", id: item.id })} disabled={busyTarget !== null}>Reject</button></div>
          {expanded && <div className="review-evidence"><RecipeAllergenResults recipe={item} ingredients={allIngredients} /><p className="form-hint">Approval is refused if any ingredient is not VERIFIED, a sub-recipe is not APPROVED, the calculation is stale, or any allergen state remains UNKNOWN.</p></div>}
          {reasonForm("recipe", item.id)}
        </article>;
      })}</div>}
    </section>
  </>;
}
