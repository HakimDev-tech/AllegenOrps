import { getCurrentOperatorId } from "../../infrastructure/persistence/operator-session";
import { useState, type FormEvent } from "react";
import { ALLERGENS } from "../../domain/allergens/catalog";
import type { AllergenState } from "../../domain/allergens/allergen-state";
import { createIngredientRevision } from "../../application/ingredients/create-use-cases";
import type { IngredientRepository } from "../../infrastructure/persistence";

const STATES: readonly AllergenState[] = ["UNKNOWN", "CONTAINS", "MAY_CONTAIN", "ABSENT_VERIFIED"];

export function IngredientCreateForm({
  repository,
  onCreated,
  onCancel
}: {
  repository: IngredientRepository;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierReference, setSupplierReference] = useState("");
  const [composition, setComposition] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [evidenceScope, setEvidenceScope] = useState("");
  const [states, setStates] = useState<Record<string, AllergenState>>(
    () => Object.fromEntries(ALLERGENS.map(item => [item.id, "UNKNOWN" as AllergenState])) as Record<string, AllergenState>
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    const hasVerifiedAbsence = Object.values(states).includes("ABSENT_VERIFIED");
    if ((sourceId.trim() && !evidenceScope.trim()) || (!sourceId.trim() && evidenceScope.trim())) {
      setError("Provide both an evidence source ID and an evidence scope, or leave both empty.");
      return;
    }
    if (hasVerifiedAbsence && (!sourceId.trim() || !evidenceScope.trim())) {
      setError("ABSENT_VERIFIED requires a documented evidence source and scope.");
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    try {
      await createIngredientRevision({
        revision: {
          id,
          ingredientId: crypto.randomUUID(),
          version: 1,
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
          status: "UNVERIFIED",
          evidenceIds: [],
          createdAt: now
        },
        actorId: getCurrentOperatorId(),
        eventId: crypto.randomUUID()
      }, { ingredients: repository });
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ingredient could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-dossier" aria-labelledby="ingredient-form-title">
      <div className="form-dossier__head">
        <div>
          <div className="dossier-header__eyebrow">NEW INGREDIENT RECORD · VERSION 1</div>
          <h2 id="ingredient-form-title">Add ingredient</h2>
        </div>
        <button type="button" className="btn btn--quiet btn--sm" onClick={onCancel}>Close</button>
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
          <h3>14 regulated allergen categories</h3>
          <p>Start with UNKNOWN unless reliable supplier evidence supports another state. UNKNOWN is not absence.</p>
        </div>

        <div className="allergen-matrix-form">
          {ALLERGENS.map(allergen => {
            const current = states[allergen.id];
            return (
              <label className={`allergen-field-card allergen-field-card--${current.toLowerCase()}`} key={allergen.id}>
                <span>{allergen.label}</span>
                <select
                  value={current}
                  onChange={e => setStates(prev => ({ ...prev, [allergen.id]: e.target.value as AllergenState }))}
                >
                  {STATES.map(state => (
                    <option value={state} key={state}>{state.replaceAll("_", " ")}</option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>

        <div className="form-subheading">
          <h3>Supplier evidence reference</h3>
          <p>Applies to all 14 assertions in this initial record. Required if any allergen is marked ABSENT VERIFIED.</p>
        </div>

        <div className="form-grid" style={{ marginTop: "10px" }}>
          <label className="field"><span>Evidence source ID</span><input maxLength={200} value={sourceId} onChange={e => setSourceId(e.target.value)} placeholder="Supplier specification reference" /></label>
          <label className="field"><span>Evidence scope</span><input maxLength={500} value={evidenceScope} onChange={e => setEvidenceScope(e.target.value)} placeholder="What this evidence covers" /></label>
        </div>

        <p className="form-hint" style={{ marginTop: "10px" }}>
          This record remains UNVERIFIED until a human reviewer completes the verification workflow.
        </p>

        {error && <div className="notice notice--error" role="alert" style={{ marginTop: "12px" }}>{error}</div>}

        <div className="form-actions" style={{ marginTop: "14px" }}>
          <button type="button" className="btn btn--quiet" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Saving…" : "Create ingredient"}</button>
        </div>
      </form>
    </section>
  );
}
