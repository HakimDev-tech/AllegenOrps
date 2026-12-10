import { getCurrentOperatorId, requireOperatorRole } from "../../infrastructure/persistence/operator-session";
import { useState } from "react";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { ALLERGENS } from "../../domain/allergens/catalog";
import { verifyIngredient, rejectIngredient } from "../../application/ingredients/review-use-cases";
import { approveRecipe, rejectRecipe } from "../../application/recipes/review-use-cases";
import { RecipeAllergenResults } from "../recipes/RecipeAllergenResults";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";

type ReviewTarget = { kind: "ingredient" | "recipe"; id: string };

export function ReviewQueue({
  ingredients,
  recipes,
  allIngredients,
  ingredientRepository,
  recipeRepository,
  onChanged
}: {
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  allIngredients: IngredientRevision[];
  ingredientRepository: IngredientRepository;
  recipeRepository: RecipeRepository;
  onChanged: () => void;
}) {
  const pendingIngredients = ingredients.filter(item => item.status === "UNVERIFIED");
  const pendingRecipes = recipes.filter(item => item.status === "REVIEW_REQUIRED");

  const [expandedIngredientId, setExpandedIngredientId] = useState<string | null>(null);
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);
  const [reasonTarget, setReasonTarget] = useState<ReviewTarget | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyTarget, setBusyTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function runAction(kind: ReviewTarget["kind"], id: string, action: "verify" | "approve" | "reject") {
    const key = `${kind}:${id}`;
    if (busyTarget) return;
    setBusyTarget(key);
    setError(null);
    setNotice(null);
    const actor = { reviewerId: getCurrentOperatorId(), reviewedAt: new Date().toISOString() };
    try {
      requireOperatorRole("ADMIN", "REVIEWER");
      if (kind === "ingredient") {
        if (action === "verify") {
          await verifyIngredient({ revisionId: id, actor, eventId: crypto.randomUUID() }, { ingredients: ingredientRepository });
        } else {
          await rejectIngredient({ revisionId: id, actor, eventId: crypto.randomUUID(), reason: reasons[key] ?? "" }, { ingredients: ingredientRepository });
        }
      } else {
        if (action === "approve") {
          await approveRecipe({ revisionId: id, actor, eventId: crypto.randomUUID() }, { ingredients: ingredientRepository, recipes: recipeRepository });
        } else {
          await rejectRecipe({ revisionId: id, actor, eventId: crypto.randomUUID(), reason: reasons[key] ?? "" }, { ingredients: ingredientRepository, recipes: recipeRepository });
        }
      }
      setReasonTarget(null);
      setReasons(current => ({ ...current, [key]: "" }));
      setNotice(
        kind === "ingredient"
          ? action === "verify"
            ? "Ingredient revision verified."
            : "Ingredient revision rejected."
          : action === "approve"
            ? "Recipe revision approved."
            : "Recipe revision rejected."
      );
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The review action could not be completed.");
    } finally {
      setBusyTarget(null);
    }
  }

  function reasonForm(kind: ReviewTarget["kind"], id: string) {
    const key = `${kind}:${id}`;
    if (reasonTarget?.kind !== kind || reasonTarget.id !== id) return null;
    return (
      <div className="dossier-panel__section" style={{ paddingTop: "12px", borderTop: "1px solid var(--rule)" }}>
        <label className="field">
          <span>Rejection reason (required)</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={reasons[key] ?? ""}
            onChange={event => setReasons(current => ({ ...current, [key]: event.target.value }))}
            placeholder="Record why this revision cannot be verified or approved…"
          />
        </label>
        <div className="review-dossier__actions">
          <button type="button" className="btn btn--quiet btn--sm" onClick={() => setReasonTarget(null)} disabled={busyTarget === key}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            onClick={() => void runAction(kind, id, "reject")}
            disabled={busyTarget !== null || !(reasons[key] ?? "").trim()}
          >
            {busyTarget === key ? "Rejecting…" : "Confirm rejection"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="dossier-header">
        <div>
          <div className="dossier-header__eyebrow">MANDATORY HUMAN SIGN-OFF GATE</div>
          <h1 className="dossier-header__title">Review Queue</h1>
          <p className="dossier-header__desc">
            Verification and approval are explicit human decisions. The system never infers compliance or certifies food safety automatically.
          </p>
        </div>
      </header>

      {error && (
        <div className="notice notice--error" role="alert">
          <strong>Review action failed</strong>
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="notice notice--success" role="status">
          <strong>Recorded</strong>
          <span>{notice}</span>
        </div>
      )}

      <div className="notice notice--warning">
        <strong>Human review is mandatory</strong>
        <span>Verify supplier evidence for ingredients before approving dependent recipes. Approval is blocked if any allergen remains UNKNOWN or dependencies are unverified.</span>
      </div>

      <section className="section-block" aria-labelledby="review-ingredients-heading">
        <div className="section-block__head">
          <h2 id="review-ingredients-heading" className="section-block__title">
            Ingredients awaiting verification ({pendingIngredients.length})
          </h2>
          <span className="section-block__sub">Requires all 14 assertions with documented source ID and scope</span>
        </div>

        {pendingIngredients.length === 0 ? (
          <div className="empty-dossier">
            <div className="empty-dossier__title">No ingredient verification pending</div>
            <p className="empty-dossier__desc">All current ingredient revisions have been reviewed.</p>
          </div>
        ) : (
          <div className="review-list">
            {pendingIngredients.map(item => {
              const key = `ingredient:${item.id}`;
              const expanded = expandedIngredientId === item.id;
              const complete = item.assertions.length === 14 && ALLERGENS.every(allergen => item.assertions.some(a => a.allergenId === allergen.id));
              const evidenceComplete = complete && item.assertions.every(a => Boolean(a.sourceId?.trim() && a.evidenceScope?.trim()));
              const unknownCount = item.assertions.filter(a => a.state === "UNKNOWN").length;

              return (
                <article className={`review-dossier ${evidenceComplete ? "review-dossier--ready" : "review-dossier--blocked"}`} key={item.id}>
                  <div className="review-dossier__head">
                    <div>
                      <h3>{item.name}</h3>
                      <div className="review-dossier__meta">
                        {item.supplierName || "Supplier not specified"} · v{item.version} · {item.assertions.length}/14 assertions · {unknownCount} UNKNOWN
                      </div>
                    </div>
                    <div className="review-dossier__badges">
                      <span className={`status-pill ${evidenceComplete ? "status-pill--approved" : "status-pill--rejected"}`}>
                        {evidenceComplete ? "Evidence complete" : "Evidence incomplete"}
                      </span>
                      <span className="status-pill status-pill--unverified">{item.status.replaceAll("_", " ")}</span>
                    </div>
                  </div>

                  <div className="review-dossier__actions">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => setExpandedIngredientId(expanded ? null : item.id)}
                      aria-expanded={expanded}
                    >
                      {expanded ? "Hide evidence" : "Review 14-allergen evidence"}
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void runAction("ingredient", item.id, "verify")}
                      disabled={busyTarget !== null || !evidenceComplete}
                    >
                      {busyTarget === key ? "Verifying…" : "Verify ingredient"}
                    </button>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => setReasonTarget({ kind: "ingredient", id: item.id })}
                      disabled={busyTarget !== null}
                    >
                      Reject
                    </button>
                  </div>

                  {expanded && (
                    <div className="dossier-panel__section" style={{ paddingTop: "12px", borderTop: "1px solid var(--rule)" }}>
                      <div className="assertion-list">
                        {ALLERGENS.map(allergen => {
                          const assertion = item.assertions.find(entry => entry.allergenId === allergen.id);
                          const state = assertion?.state ?? "UNKNOWN";
                          return (
                            <div className="assertion-row" key={allergen.id}>
                              <div>
                                <strong>{allergen.label}</strong>
                                <div className="history-item__meta">
                                  Source: {assertion?.sourceId || "Not provided"} · Scope: {assertion?.evidenceScope || "Not provided"}
                                </div>
                              </div>
                              <span className={`allergen-state allergen-state--${state.toLowerCase()}`}>
                                {state.replaceAll("_", " ")}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <p className="form-hint">
                        Verification records the reviewer and timestamp for all 14 assertions. It does not independently validate the supplier document.
                      </p>
                    </div>
                  )}

                  {reasonForm("ingredient", item.id)}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="section-block" aria-labelledby="review-recipes-heading">
        <div className="section-block__head">
          <h2 id="review-recipes-heading" className="section-block__title">
            Recipes awaiting approval ({pendingRecipes.length})
          </h2>
          <span className="section-block__sub">Requires verified ingredients, fresh calculation snapshot, and zero UNKNOWN states</span>
        </div>

        {pendingRecipes.length === 0 ? (
          <div className="empty-dossier">
            <div className="empty-dossier__title">No recipe approval pending</div>
            <p className="empty-dossier__desc">All submitted recipe revisions have been reviewed.</p>
          </div>
        ) : (
          <div className="review-list">
            {pendingRecipes.map(item => {
              const key = `recipe:${item.id}`;
              const expanded = expandedRecipeId === item.id;
              const unknownCount = item.calculatedAssertions.filter(a => a.state === "UNKNOWN").length;
              const hasCalc = item.calculatedAssertions.length > 0;
              const likelyReady = hasCalc && unknownCount === 0;

              return (
                <article className={`review-dossier ${likelyReady ? "review-dossier--ready" : "review-dossier--blocked"}`} key={item.id}>
                  <div className="review-dossier__head">
                    <div>
                      <h3>{item.name}</h3>
                      <div className="review-dossier__meta">
                        {item.lines.length} components · v{item.version} · {hasCalc ? `${unknownCount} UNKNOWN assertions` : "No calculation snapshot"}
                      </div>
                    </div>
                    <div className="review-dossier__badges">
                      <span className={`status-pill ${likelyReady ? "status-pill--approved" : "status-pill--rejected"}`}>
                        {likelyReady ? "Ready for sign-off" : "Blockers detected"}
                      </span>
                      <span className="status-pill status-pill--review_required">REVIEW REQUIRED</span>
                    </div>
                  </div>

                  <div className="review-dossier__actions">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => setExpandedRecipeId(expanded ? null : item.id)}
                      aria-expanded={expanded}
                    >
                      {expanded ? "Hide calculation" : "Inspect calculation"}
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void runAction("recipe", item.id, "approve")}
                      disabled={busyTarget !== null}
                    >
                      {busyTarget === key ? "Approving…" : "Approve recipe"}
                    </button>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => setReasonTarget({ kind: "recipe", id: item.id })}
                      disabled={busyTarget !== null}
                    >
                      Reject
                    </button>
                  </div>

                  {expanded && (
                    <div className="dossier-panel__section" style={{ paddingTop: "12px", borderTop: "1px solid var(--rule)" }}>
                      <RecipeAllergenResults recipe={item} ingredients={allIngredients} />
                      <p className="form-hint">
                        Approval is refused if any ingredient is not VERIFIED, a sub-recipe is not APPROVED, the calculation is stale, or any allergen state remains UNKNOWN.
                      </p>
                    </div>
                  )}

                  {reasonForm("recipe", item.id)}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
