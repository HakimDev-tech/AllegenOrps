import { useMemo, useState } from "react";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { ALLERGENS } from "../../domain/allergens/catalog";
import { verifyIngredient, rejectIngredient } from "../../application/ingredients/review-use-cases";
import { approveRecipe, rejectRecipe } from "../../application/recipes/review-use-cases";
import { RecipeAllergenResults } from "../recipes/RecipeAllergenResults";
import { isCurrentCalculationSnapshot } from "../recipes/calculation-snapshot";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";
import "./review-queue.css";

type ReviewTarget = { kind: "ingredient" | "recipe"; id: string };
type QueueFilter = "ALL" | "INGREDIENTS" | "RECIPES";

export function ReviewQueue({ actorId, ingredients, recipes, allIngredients, ingredientRepository, recipeRepository, onChanged }: {
  actorId: string;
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
  const [filter, setFilter] = useState<QueueFilter>("ALL");
  const [query, setQuery] = useState("");

  const ingredientNames = useMemo(() => new Map(allIngredients.map(item => [item.id, item.name] as const)), [allIngredients]);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleIngredients = useMemo(() => [...ingredients]
    .filter(item => !normalizedQuery || [item.name, item.supplierName, item.status, ...item.assertions.map(assertion => assertion.state), ...item.assertions.map(assertion => assertion.sourceId ?? "")]
      .join(" ").toLocaleLowerCase().includes(normalizedQuery))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [ingredients, normalizedQuery]);
  const visibleRecipes = useMemo(() => [...recipes]
    .filter(item => !normalizedQuery || [item.name, item.status, ...item.lines.map(line => line.kind === "INGREDIENT" ? ingredientNames.get(line.ingredientRevisionId) ?? line.ingredientRevisionId : line.recipeRevisionId)]
      .join(" ").toLocaleLowerCase().includes(normalizedQuery))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [recipes, normalizedQuery]);
  const showIngredients = filter !== "RECIPES";
  const showRecipes = filter !== "INGREDIENTS";
  const visibleCount = (showIngredients ? visibleIngredients.length : 0) + (showRecipes ? visibleRecipes.length : 0);
  const totalCount = ingredients.length + recipes.length;
  const evidenceReadyCount = ingredients.filter(item =>
    item.assertions.length === 14 &&
    ALLERGENS.every(allergen => item.assertions.some(assertion => assertion.allergenId === allergen.id)) &&
    item.assertions.every(assertion => Boolean(assertion.sourceId?.trim() && assertion.evidenceScope?.trim()))
  ).length;

  async function runAction(kind: ReviewTarget["kind"], id: string, action: "verify" | "approve" | "reject") {
    const key = kind + ":" + id;
    if (busyTarget) return;
    setBusyTarget(key);
    setError(null);
    setNotice(null);
    const actor = { reviewerId: actorId, reviewedAt: new Date().toISOString() };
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
      setNotice(kind === "ingredient"
        ? (action === "verify" ? "Ingredient revision verified." : "Ingredient revision rejected.")
        : (action === "approve" ? "Recipe revision approved." : "Recipe revision rejected."));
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
      <label className="field"><span>Reason for rejection <em>Required</em></span><textarea rows={3} maxLength={2000} value={reasons[key] ?? ""} onChange={event => setReasons(current => ({ ...current, [key]: event.target.value }))} placeholder="Record the evidence gap or reason this revision cannot be accepted." /></label>
      <div className="review-actions"><button type="button" className="button button--quiet" onClick={() => setReasonTarget(null)} disabled={busyTarget === key}>Cancel</button><button type="button" className="button button--danger" onClick={() => void runAction(kind, id, "reject")} disabled={busyTarget !== null || !(reasons[key] ?? "").trim()}>{busyTarget === key ? "Rejecting…" : "Confirm rejection"}</button></div>
    </div> : null;
  }

  return <div className="review-queue">
    <header className="review-queue__heading">
      <div><div className="eyebrow">WORKSPACE / CONTROL POINTS</div><h1>Review queue</h1><p>Evidence and formulation decisions awaiting an accountable human reviewer.</p></div>
      <div className="review-queue__open-count"><strong>{totalCount.toString().padStart(2, "0")}</strong><span>OPEN<br/>DECISIONS</span></div>
    </header>

    <section className="review-queue__control-strip" aria-label="Review queue summary">
      <div className="review-queue__summary-item"><span>INGREDIENT VERIFICATION</span><strong>{ingredients.length}</strong><small>Supplier evidence checks</small></div>
      <div className="review-queue__summary-item"><span>RECIPE APPROVAL</span><strong>{recipes.length}</strong><small>Formulation decisions</small></div>
      <div className="review-queue__summary-item"><span>EVIDENCE FIELDS COMPLETE</span><strong>{evidenceReadyCount}<small> / {ingredients.length}</small></strong><small>Completeness is not verification</small></div>
    </section>

    <div className="review-queue__principle"><span className="review-queue__principle-mark" aria-hidden="true">!</span><div><strong>Human review is mandatory.</strong><p>Calculation and field completeness provide context only. They do not verify supplier evidence, approve a formulation or certify food safety.</p></div></div>

    {error && <div className="notice notice--error" role="alert"><strong>Review action failed.</strong><span>{error}</span></div>}
    {notice && <div className="notice notice--success" role="status" aria-live="polite">{notice}</div>}

    <section className="review-queue__worklist" aria-label="Pending review worklist">
      <div className="review-queue__worklist-head">
        <div><span className="review-queue__kicker">DECISION REGISTER</span><h2>Pending decisions</h2><p>Oldest pending revisions appear first within each workstream.</p></div>
        <div className="review-queue__result-count"><strong>{visibleCount}</strong><span>of {totalCount} shown</span></div>
      </div>
      <div className="review-queue__toolbar">
        <div className="review-queue__filters" role="group" aria-label="Filter review queue">
          <button type="button" className={filter === "ALL" ? "review-queue__filter is-active" : "review-queue__filter"} onClick={() => setFilter("ALL")} aria-pressed={filter === "ALL"}>All <span>{totalCount}</span></button>
          <button type="button" className={filter === "INGREDIENTS" ? "review-queue__filter is-active" : "review-queue__filter"} onClick={() => setFilter("INGREDIENTS")} aria-pressed={filter === "INGREDIENTS"}>Ingredients <span>{ingredients.length}</span></button>
          <button type="button" className={filter === "RECIPES" ? "review-queue__filter is-active" : "review-queue__filter"} onClick={() => setFilter("RECIPES")} aria-pressed={filter === "RECIPES"}>Recipes <span>{recipes.length}</span></button>
        </div>
        <label className="review-queue__search"><span className="sr-only">Search pending reviews</span><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name, supplier, component…" /></label>
      </div>

      {totalCount === 0 ? <div className="review-queue__empty"><span>✓</span><strong>No pending decisions</strong><p>There are currently no ingredient verifications or recipe approvals waiting in this queue.</p></div>
        : visibleCount === 0 ? <div className="compact-empty" role="status">No pending records match this search. Clear the search or change the workstream filter.</div>
        : <div className="review-queue__groups">
          {showIngredients && <section className="review-queue__group" aria-labelledby="review-ingredients-title">
            <div className="review-queue__group-heading"><div><span className="review-queue__kicker">01 / SOURCE EVIDENCE</span><h3 id="review-ingredients-title">Ingredient verification</h3></div><span>{visibleIngredients.length} pending</span></div>
            {visibleIngredients.length === 0 ? <p className="review-queue__group-empty">No ingredient revisions match this view.</p> : <div className="review-queue__cards">{visibleIngredients.map(item => {
              const key = "ingredient:" + item.id;
              const expanded = expandedIngredientId === item.id;
              const complete = item.assertions.length === 14 && ALLERGENS.every(allergen => item.assertions.some(assertion => assertion.allergenId === allergen.id));
              const evidenceComplete = complete && item.assertions.every(assertion => Boolean(assertion.sourceId?.trim() && assertion.evidenceScope?.trim()));
              const missing = 14 - item.assertions.length;
              return <article className="review-card review-card--ingredient" key={item.id}>
                <div className="review-card__topline"><span>INGREDIENT RECORD</span><span className="review-card__reference">REVISION {item.version}</span></div>
                <div className="review-card__header"><div><h4 className="review-card__name">{item.name}</h4><p className="review-card__subtitle">{item.supplierName || "Supplier not specified"}</p></div><span className="review-card__status">{item.status.replaceAll("_", " ")}</span></div>
                <div className="review-card__facts"><div><span>ALLERGEN ASSERTIONS</span><strong>{item.assertions.length} / 14</strong></div><div><span>EVIDENCE METADATA</span><strong className={evidenceComplete ? "is-ready" : "is-incomplete"}>{evidenceComplete ? "Fields present" : "Incomplete"}</strong></div><div><span>MISSING ASSERTIONS</span><strong>{Math.max(0, missing)}</strong></div></div>
                <div className="review-card__actions"><button type="button" className="button button--quiet" onClick={() => setExpandedIngredientId(expanded ? null : item.id)} aria-expanded={expanded}>{expanded ? "Close evidence" : "Inspect evidence"}</button><button type="button" className="button button--primary" onClick={() => void runAction("ingredient", item.id, "verify")} disabled={busyTarget !== null || !evidenceComplete}>{busyTarget === key ? "Verifying…" : "Verify ingredient"}</button><button type="button" className="button button--quiet review-card__reject" onClick={() => setReasonTarget({ kind: "ingredient", id: item.id })} disabled={busyTarget !== null}>Reject</button></div>
                {!evidenceComplete && <p className="review-card__constraint">Verification unavailable: all 14 assertions and their source and scope fields must be present.</p>}
                {expanded && <div className="review-evidence"><div className="review-evidence__heading"><strong>Evidence matrix</strong><span>14-category profile</span></div><div className="review-evidence__grid">{ALLERGENS.map(allergen => {
                  const assertion = item.assertions.find(entry => entry.allergenId === allergen.id);
                  return <div className="review-evidence__item" key={allergen.id}><strong>{allergen.label}</strong><span className={"review-evidence__state review-evidence__state--" + (assertion?.state.toLowerCase() ?? "missing")}>{assertion?.state.replaceAll("_", " ") ?? "MISSING ASSERTION"}</span><small>Source: {assertion?.sourceId || "Not provided"}</small><small>Scope: {assertion?.evidenceScope || "Not provided"}</small></div>;
                })}</div><p className="form-hint">The verification action records reviewer identity and timestamp. It does not independently validate the supplier document or guarantee absence of cross-contact.</p></div>}
                {reasonForm("ingredient", item.id)}
              </article>;
            })}</div>}
          </section>}

          {showRecipes && <section className="review-queue__group" aria-labelledby="review-recipes-title">
            <div className="review-queue__group-heading"><div><span className="review-queue__kicker">02 / FORMULATION CONTROL</span><h3 id="review-recipes-title">Recipe approval</h3></div><span>{visibleRecipes.length} pending</span></div>
            {visibleRecipes.length === 0 ? <p className="review-queue__group-empty">No recipe revisions match this view.</p> : <div className="review-queue__cards">{visibleRecipes.map(item => {
              const key = "recipe:" + item.id;
              const expanded = expandedRecipeId === item.id;
              const ingredientsInRecipe = item.lines.filter(line => line.kind === "INGREDIENT").length;
              const subRecipesInRecipe = item.lines.length - ingredientsInRecipe;
              const calculated = isCurrentCalculationSnapshot(item);
              return <article className="review-card review-card--recipe" key={item.id}>
                <div className="review-card__topline"><span>RECIPE REVISION</span><span className="review-card__reference">REVISION {item.version}</span></div>
                <div className="review-card__header"><div><h4 className="review-card__name">{item.name}</h4><p className="review-card__subtitle">{ingredientsInRecipe} ingredients · {subRecipesInRecipe} sub-recipes · {item.lines.length} components</p></div><span className="review-card__status">REVIEW REQUIRED</span></div>
                <div className="review-card__facts"><div><span>CALCULATION SNAPSHOT</span><strong className={calculated ? "is-ready" : "is-incomplete"}>{calculated ? "Current · 14 / 14" : "Refresh required"}</strong></div><div><span>COMPOSITION</span><strong>{item.lines.length ? "Recorded" : "Empty"}</strong></div><div><span>HUMAN DECISION</span><strong className="is-pending">Pending</strong></div></div>
                <div className="review-card__actions"><button type="button" className="button button--quiet" onClick={() => setExpandedRecipeId(expanded ? null : item.id)} aria-expanded={expanded}>{expanded ? "Close calculation" : "Inspect calculation"}</button><button type="button" className="button button--primary" onClick={() => void runAction("recipe", item.id, "approve")} disabled={busyTarget !== null || !calculated}>{busyTarget === key ? "Approving…" : "Approve recipe"}</button><button type="button" className="button button--quiet review-card__reject" onClick={() => setReasonTarget({ kind: "recipe", id: item.id })} disabled={busyTarget !== null}>Reject</button></div>
                {!calculated && <p className="review-card__constraint">Approval unavailable: recalculate this recipe using the current engine and all 14 distinct allergen categories.</p>}
                {expanded && <div className="review-evidence"><div className="review-evidence__heading"><strong>Calculated allergen profile</strong><span>{calculated ? "Current 14-category snapshot" : "Stale or incomplete snapshot"}</span></div><RecipeAllergenResults recipe={item} ingredients={allIngredients} /><p className="form-hint">Approval is refused if an ingredient is not VERIFIED, a sub-recipe is not APPROVED, the calculation is stale, or any allergen state remains UNKNOWN. A complete snapshot is not itself an approval.</p></div>}
                {reasonForm("recipe", item.id)}
              </article>;
            })}</div>}
          </section>}
        </div>}
    </section>
  </div>;
}
