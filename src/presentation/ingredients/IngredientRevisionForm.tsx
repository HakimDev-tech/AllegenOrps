import { getCurrentOperatorId } from "../../infrastructure/persistence/operator-session";
import { useState, type FormEvent } from "react";
import { ALLERGENS } from "../../domain/allergens/catalog";
import type { AllergenAssertion, AllergenState } from "../../domain/allergens/allergen-state";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { reviseIngredientAndPropagate } from "../../application/ingredients/create-use-cases";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";

const STATES: readonly AllergenState[] = ["UNKNOWN", "CONTAINS", "MAY_CONTAIN", "ABSENT_VERIFIED"];

export function IngredientRevisionForm({
  ingredient,
  recipeRevisions,
  ingredients,
  recipes,
  onSaved,
  onCancel
}: {
  ingredient: IngredientRevision;
  recipeRevisions: readonly RecipeRevision[];
  ingredients: IngredientRepository;
  recipes: RecipeRepository;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(ingredient.name);
  const [brand, setBrand] = useState(ingredient.brand ?? "");
  const [supplierName, setSupplierName] = useState(ingredient.supplierName ?? "");
  const [supplierReference, setSupplierReference] = useState(ingredient.supplierReference ?? "");
  const [composition, setComposition] = useState(ingredient.composition);
  const [assertions, setAssertions] = useState<Record<string, AllergenAssertion>>(() => Object.fromEntries(
    ALLERGENS.map(allergen => {
      const previous = ingredient.assertions.find(item => item.allergenId === allergen.id);
      return [allergen.id, {
        allergenId: allergen.id,
        state: previous?.state ?? "UNKNOWN",
        ...(previous?.sourceId ? { sourceId: previous.sourceId } : {}),
        ...(previous?.evidenceScope ? { evidenceScope: previous.evidenceScope } : {})
      }];
    })
  ) as Record<string, AllergenAssertion>);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateAssertion(id: string, patch: Partial<AllergenAssertion>) {
    setAssertions(current => ({ ...current, [id]: { ...current[id], ...patch } }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    const nextAssertions = ALLERGENS.map(allergen => assertions[allergen.id]);
    const invalidEvidence = nextAssertions.find(assertion =>
      (assertion.state === "ABSENT_VERIFIED" && (!assertion.sourceId?.trim() || !assertion.evidenceScope?.trim())) ||
      (Boolean(assertion.sourceId?.trim()) !== Boolean(assertion.evidenceScope?.trim()))
    );
    if (invalidEvidence) {
      setError("Each ABSENT_VERIFIED assertion requires its own evidence source ID and scope. Other evidence fields must also be supplied as a pair.");
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const newRecipeRevisionIds = new Map(recipeRevisions.map(revision => [revision.id, crypto.randomUUID()]));
    try {
      await reviseIngredientAndPropagate({
        previousRevisionId: ingredient.id,
        draft: {
          id: crypto.randomUUID(),
          createdAt: now,
          name: name.trim(),
          ...(brand.trim() ? { brand: brand.trim() } : {}),
          ...(supplierName.trim() ? { supplierName: supplierName.trim() } : {}),
          ...(supplierReference.trim() ? { supplierReference: supplierReference.trim() } : {}),
          composition: composition.trim(),
          assertions: nextAssertions,
          evidenceIds: []
        },
        actorId: getCurrentOperatorId(),
        eventId: crypto.randomUUID(),
        createdAt: now,
        newRecipeRevisionIds
      }, { ingredients, recipes });
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The revision could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-dossier" aria-labelledby="ingredient-revision-title">
      <div className="form-dossier__head">
        <div>
          <div className="dossier-header__eyebrow">NEW REVISION · VERSION {ingredient.version + 1}</div>
          <h2 id="ingredient-revision-title">Revise {ingredient.name}</h2>
          <p className="form-hint">The previous revision remains in history. This new revision returns to UNVERIFIED.</p>
        </div>
        <button type="button" className="btn btn--quiet btn--sm" onClick={onCancel} disabled={saving}>Close</button>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field"><span>Ingredient name *</span><input required maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
          <label className="field"><span>Brand</span><input maxLength={120} value={brand} onChange={e => setBrand(e.target.value)} /></label>
          <label className="field"><span>Supplier</span><input maxLength={160} value={supplierName} onChange={e => setSupplierName(e.target.value)} /></label>
          <label className="field"><span>Supplier reference</span><input maxLength={120} value={supplierReference} onChange={e => setSupplierReference(e.target.value)} /></label>
          <label className="field field--wide"><span>Composition / ingredient declaration</span><textarea maxLength={10000} rows={3} value={composition} onChange={e => setComposition(e.target.value)} /></label>
        </div>

        <div className="form-subheading">
          <h3>Allergen assertions · 14 categories</h3>
          <p>Evidence is captured per allergen. Previous reviewer and verification timestamps are deliberately cleared.</p>
        </div>

        <div className="allergen-revision-table" style={{ marginTop: "10px" }}>
          {ALLERGENS.map(allergen => {
            const current = assertions[allergen.id];
            return (
              <div
                className="allergen-revision-row"
                style={{
                  borderLeftColor: `var(--${current.state === "CONTAINS" ? "contains" : current.state === "MAY_CONTAIN" ? "may" : current.state === "ABSENT_VERIFIED" ? "absent" : "unknown"}-border)`
                }}
                key={allergen.id}
              >
                <strong>{allergen.label}</strong>
                <select
                  aria-label={`${allergen.label} state`}
                  value={current.state}
                  onChange={e => updateAssertion(allergen.id, { state: e.target.value as AllergenState })}
                >
                  {STATES.map(state => (
                    <option value={state} key={state}>{state.replaceAll("_", " ")}</option>
                  ))}
                </select>
                <input
                  aria-label={`${allergen.label} evidence source ID`}
                  maxLength={200}
                  placeholder="Source ID"
                  value={current.sourceId ?? ""}
                  onChange={e => updateAssertion(allergen.id, { sourceId: e.target.value })}
                />
                <input
                  aria-label={`${allergen.label} evidence scope`}
                  maxLength={500}
                  placeholder="Evidence scope"
                  value={current.evidenceScope ?? ""}
                  onChange={e => updateAssertion(allergen.id, { evidenceScope: e.target.value })}
                />
              </div>
            );
          })}
        </div>

        <div className="notice notice--warning" style={{ marginTop: "14px" }}>
          <strong>Downstream impact</strong>
          <span>Every current recipe depending directly or indirectly on this ingredient receives a new REVIEW_REQUIRED revision. Existing approved revisions are preserved.</span>
        </div>

        {error && <div className="notice notice--error" role="alert" style={{ marginTop: "12px" }}>{error}</div>}

        <div className="form-actions" style={{ marginTop: "14px" }}>
          <button type="button" className="btn btn--quiet" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Applying change…" : "Create revision & propagate"}</button>
        </div>
      </form>
    </section>
  );
}
