import { useState, type FormEvent } from "react";
import { ALLERGENS } from "../../domain/allergens/catalog";
import type { AllergenState } from "../../domain/allergens/allergen-state";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { reviseIngredientAndPropagate } from "../../application/ingredients/create-use-cases";
import type { IngredientRepository, RecipeRepository } from "../../infrastructure/persistence";

const STATES: readonly AllergenState[] = ["UNKNOWN", "CONTAINS", "MAY_CONTAIN", "ABSENT_VERIFIED"];

export function IngredientRevisionForm({ ingredient, recipeRevisions, ingredients, recipes, onSaved, onCancel }: {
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
  const [sourceId, setSourceId] = useState(ingredient.assertions.find(item => item.sourceId)?.sourceId ?? "");
  const [evidenceScope, setEvidenceScope] = useState(ingredient.assertions.find(item => item.evidenceScope)?.evidenceScope ?? "");
  const [states, setStates] = useState<Record<string, AllergenState>>(() => Object.fromEntries(
    ALLERGENS.map(item => [item.id, ingredient.assertions.find(assertion => assertion.allergenId === item.id)?.state ?? "UNKNOWN"])
  ) as Record<string, AllergenState>);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    const hasVerifiedAbsence = Object.values(states).includes("ABSENT_VERIFIED");
    if ((sourceId.trim() && !evidenceScope.trim()) || (!sourceId.trim() && evidenceScope.trim())) {
      setError("Provide both an evidence source ID and evidence scope, or leave both empty.");
      return;
    }
    if (hasVerifiedAbsence && (!sourceId.trim() || !evidenceScope.trim())) {
      setError("ABSENT_VERIFIED requires a documented evidence source and scope.");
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
          assertions: ALLERGENS.map(allergen => ({
            allergenId: allergen.id,
            state: states[allergen.id],
            ...(sourceId.trim() ? { sourceId: sourceId.trim() } : {}),
            ...(evidenceScope.trim() ? { evidenceScope: evidenceScope.trim() } : {})
          })),
          evidenceIds: []
        },
        actorId: "local-operator",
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

  return <section className="form-panel" aria-labelledby="ingredient-revision-title">
    <div className="form-panel__heading">
      <div><div className="eyebrow">NEW REVISION · V{ingredient.version + 1}</div><h2 id="ingredient-revision-title">Revise {ingredient.name}</h2><p className="form-hint">The previous revision remains in history. This revision returns to UNVERIFIED.</p></div>
      <button type="button" className="button button--quiet" onClick={onCancel} disabled={saving}>Close</button>
    </div>
    <form onSubmit={submit}>
      <div className="form-grid">
        <label className="field"><span>Ingredient name *</span><input required maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="field"><span>Brand</span><input maxLength={120} value={brand} onChange={e => setBrand(e.target.value)} /></label>
        <label className="field"><span>Supplier</span><input maxLength={160} value={supplierName} onChange={e => setSupplierName(e.target.value)} /></label>
        <label className="field"><span>Supplier reference</span><input maxLength={120} value={supplierReference} onChange={e => setSupplierReference(e.target.value)} /></label>
        <label className="field field--wide"><span>Composition / ingredient declaration</span><textarea maxLength={10000} rows={3} value={composition} onChange={e => setComposition(e.target.value)} /></label>
      </div>
      <div className="form-subheading"><h3>Allergen assertions · 14 categories</h3><p>Review every assertion. Previous verification metadata is not carried forward.</p></div>
      <div className="allergen-entry-list">
        {ALLERGENS.map(allergen => <label className="allergen-entry" key={allergen.id}><span>{allergen.label}</span><select value={states[allergen.id]} onChange={e => setStates(current => ({ ...current, [allergen.id]: e.target.value as AllergenState }))}>{STATES.map(state => <option value={state} key={state}>{state.replaceAll("_", " ")}</option>)}</select></label>)}
      </div>
      <div className="form-grid form-grid--evidence">
        <label className="field"><span>Evidence source ID</span><input maxLength={200} value={sourceId} onChange={e => setSourceId(e.target.value)} /></label>
        <label className="field"><span>Evidence scope</span><input maxLength={500} value={evidenceScope} onChange={e => setEvidenceScope(e.target.value)} /></label>
      </div>
      <div className="notice notice--warning"><strong>Downstream impact</strong><span>Every current recipe depending directly or indirectly on this ingredient receives a new REVIEW_REQUIRED revision. Existing approved revisions are preserved.</span></div>
      {error && <div className="notice notice--error" role="alert">{error}</div>}
      <div className="form-actions"><button type="button" className="button button--quiet" onClick={onCancel} disabled={saving}>Cancel</button><button type="submit" className="button button--primary" disabled={saving}>{saving ? "Applying change…" : "Create revision & propagate"}</button></div>
    </form>
  </section>;
}
