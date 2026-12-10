import { useMemo, useState, type FormEvent } from "react";
import { ALLERGENS, type AllergenId } from "../../domain/allergens/catalog";
import type {
  CrossContactAllergenScope,
  CrossContactRevision,
  CrossContactScope,
  CrossContactSource,
  CrossContactStage
} from "../../domain/cross-contact/cross-contact";
import {
  activateCrossContactRecord,
  createCrossContactRecord,
  retireCrossContactRecord,
  reviseCrossContactRecord,
  type CrossContactDraft
} from "../../application/cross-contact/use-cases";
import type { CrossContactRepository } from "../../infrastructure/persistence";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import type { RecipeRepository } from "../../infrastructure/persistence";
import { RegistryToolbar } from "../registry/RegistryToolbar";
import { filterRegistryRecords, type RegistrySort } from "../registry/registry-utils";

const STAGES: { value: CrossContactStage; label: string }[] = [
  { value: "RECEIVING", label: "Receiving" }, { value: "STORAGE", label: "Storage" },
  { value: "PREPARATION", label: "Preparation" }, { value: "BAKING", label: "Baking" },
  { value: "DISPLAY", label: "Display" }, { value: "SERVICE", label: "Service" },
  { value: "CLEANING", label: "Cleaning" }, { value: "TRANSPORT", label: "Transport" }
];
const SOURCES: { value: CrossContactSource; label: string }[] = [
  { value: "SHARED_EQUIPMENT", label: "Shared equipment" }, { value: "UTENSILS", label: "Utensils" },
  { value: "SURFACES", label: "Work surfaces" }, { value: "STORAGE", label: "Storage" },
  { value: "HANDLING", label: "Handling" }, { value: "AIRBORNE_DUST", label: "Airborne dust" },
  { value: "OTHER", label: "Other" }
];
const STATUS_LABELS: Record<CrossContactRevision["status"], string> = {
  DRAFT: "Draft", ACTIVE: "Active", REVIEW_REQUIRED: "Review required", RETIRED: "Retired"
};

function latestRecords(rows: readonly CrossContactRevision[]): CrossContactRevision[] {
  const latest = new Map<string, CrossContactRevision>();
  for (const row of rows) {
    const current = latest.get(row.recordId);
    if (!current || row.version > current.version) latest.set(row.recordId, row);
  }
  return [...latest.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function CrossContactPage({ actorId, records, recipes, repository, recipeRepository, onChanged }: {
  actorId: string;
  records: CrossContactRevision[];
  recipes: RecipeRevision[];
  repository: CrossContactRepository;
  recipeRepository: RecipeRepository;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<CrossContactRevision | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const current = useMemo(() => latestRecords(records), [records]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [stage, setStage] = useState("ALL");
  const [source, setSource] = useState("ALL");
  const [scope, setScope] = useState("ALL");
  const [sort, setSort] = useState<RegistrySort>("name-asc");
  const filteredRecords = useMemo(() => filterRegistryRecords(current, {
    query,
    status,
    facets: { stage, source, scope },
    sort,
    getStatus: item => item.status,
    getFacets: item => ({ stage: item.stage, source: item.source, scope: item.scope }),
    getSearchText: item => [
      item.title, item.scenario, item.location ?? "", item.stage, item.source, item.scope,
      item.allergenScope, item.allergenIds.join(" "), item.controlMeasures ?? "",
      item.responsiblePerson ?? "", item.evidenceReference ?? "", item.recipeId ?? "",
      recipes.find(recipe => recipe.recipeId === item.recipeId)?.name ?? ""
    ].join(" "),
    getName: item => item.title,
    getDate: item => item.createdAt
  }), [current, recipes, query, status, stage, source, scope, sort]);
  const resetFilters = () => {
    setQuery(""); setStatus("ALL"); setStage("ALL"); setSource("ALL"); setScope("ALL"); setSort("name-asc");
  };
  const filtersActive = Boolean(query.trim()) || status !== "ALL" || stage !== "ALL" || source !== "ALL" || scope !== "ALL" || sort !== "name-asc";

  async function activate(record: CrossContactRevision) {
    if (busyId) return;
    setBusyId(record.id); setError(null); setNotice(null);
    try {
      await activateCrossContactRecord({
        sourceRevisionId: record.id, revisionId: crypto.randomUUID(),
        reviewerId: actorId, eventId: crypto.randomUUID(), reviewedAt: new Date().toISOString()
      }, { crossContacts: repository, recipes: recipeRepository });
      setNotice(`Cross-contact record "${record.title}" activated after human review.`);
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cross-contact record could not be activated.");
    } finally { setBusyId(null); }
  }

  async function retire(record: CrossContactRevision) {
    if (busyId || !window.confirm("Retire this cross-contact record? Its history will be preserved.")) return;
    setBusyId(record.id); setError(null); setNotice(null);
    try {
      await retireCrossContactRecord({
        sourceRevisionId: record.id, revisionId: crypto.randomUUID(),
        actorId: actorId, eventId: crypto.randomUUID(), retiredAt: new Date().toISOString()
      }, { crossContacts: repository, recipes: recipeRepository });
      setNotice(`Cross-contact record "${record.title}" retired. Its revision history is preserved.`);
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cross-contact record could not be retired.");
    } finally { setBusyId(null); }
  }

  const activeCount = current.filter(item => item.status === "ACTIVE").length;
  const reviewCount = current.filter(item => item.status === "REVIEW_REQUIRED").length;
  const draftCount = current.filter(item => item.status === "DRAFT").length;
  const unknownScopeCount = current.filter(item => item.allergenScope === "UNKNOWN").length;

  return <div className="cross-contact-register">
    <div className="page-heading cross-contact-register__heading">
      <div><div className="eyebrow">WORKSPACE / FOOD SAFETY OPERATIONS</div><h1>Cross-contact register</h1>
        <p>Operator-maintained records of potential allergen transfer during handling, storage, preparation and service.</p></div>
    </div>
    <section className="cross-contact-register__summary" aria-label="Register summary">
      <div className="cross-contact-register__summary-lead"><span className="cross-contact-register__kicker">CURRENT REGISTER</span><strong>{current.length.toString().padStart(2, "0")}</strong><small>latest record revisions</small></div>
      <div className="cross-contact-register__metric"><span>ACTIVE</span><strong>{activeCount}</strong><small>declared controls</small></div>
      <div className="cross-contact-register__metric cross-contact-register__metric--review"><span>REVIEW REQUIRED</span><strong>{reviewCount}</strong><small>human decision pending</small></div>
      <div className="cross-contact-register__metric"><span>DRAFT</span><strong>{draftCount}</strong><small>not yet activated</small></div>
      <div className="cross-contact-register__metric cross-contact-register__metric--unknown"><span>UNKNOWN SCOPE</span><strong>{unknownScopeCount}</strong><small>allergen scope unresolved</small></div>
    </section>
    <div className="cross-contact-register__notice notice notice--warning" role="note">
      This register records identified situations and declared controls. It does not calculate risk, verify cleaning effectiveness or certify that cross-contact has been prevented.
    </div>
    {error && <div className="notice notice--error" role="alert">{error}</div>}
    {notice && <div className="notice notice--success" role="status" aria-live="polite"><span>{notice}</span><button type="button" className="button button--quiet" onClick={() => setNotice(null)}>Dismiss</button></div>}
    <div className="cross-contact-register__toolbar list-toolbar">
      <div className="list-summary"><span className="cross-contact-register__kicker">RECORD LEDGER</span><strong>{filteredRecords.length} <small>of {current.length}</small></strong><span>Latest revision per record · history retained</span></div>
      <button type="button" className="button button--primary" onClick={() => { setEditing(null); setCreating(true); }}>＋ Add cross-contact record</button>
    </div>
    <RegistryToolbar
      id="cross-contact"
      query={query}
      onQueryChange={setQuery}
      status={status}
      statusOptions={[
        { value: "ALL", label: "All statuses" },
        ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))
      ]}
      onStatusChange={setStatus}
      sort={sort}
      onSortChange={setSort}
      facets={[
        { key: "stage", label: "Process stage", value: stage, options: [{ value: "ALL", label: "All stages" }, ...STAGES.map(item => ({ value: item.value, label: item.label }))], onChange: setStage },
        { key: "source", label: "Transfer source", value: source, options: [{ value: "ALL", label: "All sources" }, ...SOURCES.map(item => ({ value: item.value, label: item.label }))], onChange: setSource },
        { key: "scope", label: "Scope", value: scope, options: [{ value: "ALL", label: "All scopes" }, { value: "WORKSPACE", label: "Workspace-wide" }, { value: "RECIPE", label: "Specific recipe" }], onChange: setScope }
      ]}
      total={current.length}
      shown={filteredRecords.length}
      onReset={resetFilters}
      active={filtersActive}
    />
    {current.length === 0
      ? <div className="empty-state"><span className="empty-state__mark" aria-hidden="true">＋</span><h3>No cross-contact records</h3><p>Record a potential transfer route such as shared equipment, utensils, surfaces or storage. An empty register is not evidence that no cross-contact exists.</p></div>
      : filteredRecords.length === 0
        ? <div className="compact-empty" role="status">No cross-contact records match the current search and filters. Clear filters to see the full register.</div>
        : <div className="cross-contact-register__list">
        {filteredRecords.map(record => <article className="cross-contact-register__record" key={record.id}>
          <div className="cross-contact-register__record-head">
            <div><div className="cross-contact-register__route"><span>{record.stage.replaceAll("_", " ")}</span><i aria-hidden="true">/</i><span>{record.source.replaceAll("_", " ")}</span></div><h2>{record.title}</h2>
              <p>{record.scope === "WORKSPACE" ? "Workspace-wide" : `Recipe: ${recipes.find(item => item.recipeId === record.recipeId)?.name ?? "Unavailable recipe"}`} {record.location ? `· ${record.location}` : ""}</p></div>
            <span className={"cross-contact-register__status cross-contact-register__status--" + record.status.toLowerCase().replaceAll("_", "-")}>{STATUS_LABELS[record.status]}</span>
          </div>
          <p className="cross-contact-register__scenario">{record.scenario}</p>
          <div className="cross-contact-register__facts">
            <div><span>Affected allergens</span><strong>{record.allergenScope === "UNKNOWN" ? "Not identified" : record.allergenScope === "ALL_ALLERGENS" ? "All regulated allergens" : record.allergenIds.map(id => ALLERGENS.find(item => item.id === id)?.label ?? id).join(", ")}</strong></div>
            <div><span>Declared controls</span><strong>{record.controlMeasures || "Not recorded"}</strong></div>
            <div><span>Responsible person</span><strong>{record.responsiblePerson || "Not assigned"}</strong></div>
            <div><span>Review due</span><strong>{record.reviewDueAt || "Not scheduled"}</strong></div>
          </div>
          {record.evidenceReference && <p className="cross-contact-register__evidence">Evidence / reference: {record.evidenceReference}</p>}
          {record.reviewedAt && <p className="cross-contact-evidence">Last recorded review: {record.reviewedAt.slice(0, 10)} · {record.reviewerId}</p>}
          <div className="review-actions">
            <button type="button" className="button button--quiet" onClick={() => setExpandedRecordId(current => current === record.recordId ? null : record.recordId)} aria-expanded={expandedRecordId === record.recordId}>{expandedRecordId === record.recordId ? "Hide history" : "View history"}</button>
            {record.status !== "RETIRED" && <button type="button" className="button button--quiet" onClick={() => { setCreating(false); setEditing(record); }}>New revision</button>}
            {(record.status === "DRAFT" || record.status === "REVIEW_REQUIRED") && <button type="button" className="button button--primary" disabled={busyId !== null} onClick={() => activate(record)}>{busyId === record.id ? "Activating…" : "Review & activate"}</button>}
            {record.status !== "RETIRED" && <button type="button" className="button button--danger" disabled={busyId !== null} onClick={() => retire(record)}>{busyId === record.id ? "Retiring…" : "Retire"}</button>}
          </div>
          <div className="cross-contact-register__version">Record {record.recordId} · revision v{record.version} · created {record.createdAt.slice(0, 10)}</div>
          {expandedRecordId === record.recordId && <ol className="cross-contact-history" aria-label="Cross-contact revision history">
            {records.filter(item => item.recordId === record.recordId).sort((a, b) => a.version - b.version).map(item => <li key={item.id}><strong>v{item.version} · {STATUS_LABELS[item.status]}</strong><span>{item.createdAt.slice(0, 10)} · {item.title}</span><p>{item.scenario}</p>{item.controlMeasures && <small>Declared controls: {item.controlMeasures}</small>}</li>)}
          </ol>}
        </article>)}
      </div>}
    {(creating || editing) && <CrossContactForm
      actorId={actorId}
      key={editing?.id ?? "new"}
      source={editing}
      recipes={recipes}
      repository={repository}
      recipeRepository={recipeRepository}
      onCancel={() => { setCreating(false); setEditing(null); }}
      onSaved={() => { setCreating(false); setEditing(null); setNotice(editing ? "Cross-contact revision saved. The previous revision remains in history." : "Cross-contact record created as a draft; activation still requires human review."); onChanged(); }}
    />}
  </div>;
}

function CrossContactForm({ actorId, source, recipes, repository, recipeRepository, onCancel, onSaved }: {
  actorId: string;
  source: CrossContactRevision | null;
  recipes: RecipeRevision[];
  repository: CrossContactRepository;
  recipeRepository: RecipeRepository;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(source?.title ?? "");
  const [scope, setScope] = useState<CrossContactScope>(source?.scope ?? "WORKSPACE");
  const [recipeId, setRecipeId] = useState(source?.recipeId ?? "");
  const [stage, setStage] = useState<CrossContactStage>(source?.stage ?? "PREPARATION");
  const [origin, setOrigin] = useState<CrossContactSource>(source?.source ?? "SHARED_EQUIPMENT");
  const [location, setLocation] = useState(source?.location ?? "");
  const [allergenScope, setAllergenScope] = useState<CrossContactAllergenScope>(source?.allergenScope ?? "UNKNOWN");
  const [allergenIds, setAllergenIds] = useState<AllergenId[]>([...(source?.allergenIds ?? [])]);
  const [scenario, setScenario] = useState(source?.scenario ?? "");
  const [controlMeasures, setControlMeasures] = useState(source?.controlMeasures ?? "");
  const [responsiblePerson, setResponsiblePerson] = useState(source?.responsiblePerson ?? "");
  const [reviewDueAt, setReviewDueAt] = useState(source?.reviewDueAt ?? "");
  const [evidenceReference, setEvidenceReference] = useState(source?.evidenceReference ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleAllergen(id: AllergenId, checked: boolean) {
    setAllergenIds(current => checked
      ? current.includes(id) ? current : [...current, id]
      : current.filter(item => item !== id));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError(null);
    const now = new Date().toISOString();
    const draft: CrossContactDraft = {
      title: title.trim(),
      scope,
      ...(scope === "RECIPE" ? { recipeId } : {}),
      stage,
      source: origin,
      ...(location.trim() ? { location: location.trim() } : {}),
      allergenScope,
      allergenIds: allergenScope === "SPECIFIC" ? allergenIds : [],
      scenario: scenario.trim(),
      ...(controlMeasures.trim() ? { controlMeasures: controlMeasures.trim() } : {}),
      ...(responsiblePerson.trim() ? { responsiblePerson: responsiblePerson.trim() } : {}),
      ...(reviewDueAt ? { reviewDueAt } : {}),
      ...(evidenceReference.trim() ? { evidenceReference: evidenceReference.trim() } : {})
    };
    try {
      if (source) {
        await reviseCrossContactRecord({
          sourceRevisionId: source.id, revisionId: crypto.randomUUID(), draft,
          actorId: actorId, eventId: crypto.randomUUID(), createdAt: now
        }, { crossContacts: repository, recipes: recipeRepository });
      } else {
        const revision: CrossContactRevision = {
          ...draft, id: crypto.randomUUID(), recordId: crypto.randomUUID(), version: 1,
          status: "DRAFT", createdAt: now
        };
        await createCrossContactRecord({
          revision, actorId: actorId, eventId: crypto.randomUUID()
        }, { crossContacts: repository, recipes: recipeRepository });
      }
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cross-contact record could not be saved.");
    } finally { setSaving(false); }
  }

  return <section className="form-panel cross-contact-form" aria-labelledby="cross-contact-form-title">
    <div className="form-panel__heading"><div><div className="eyebrow">{source ? `NEW REVISION · v${source.version + 1}` : "NEW RECORD · VERSION 1"}</div><h2 id="cross-contact-form-title">{source ? "Revise cross-contact record" : "Record a cross-contact situation"}</h2></div>
      <button type="button" className="button button--quiet" onClick={onCancel} disabled={saving}>Close</button></div>
    <form onSubmit={submit}>
      <div className="form-grid">
        <label className="field field--wide"><span>Record title *</span><input required minLength={3} maxLength={160} value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label className="field"><span>Applies to *</span><select value={scope} onChange={event => setScope(event.target.value as CrossContactScope)}><option value="WORKSPACE">Entire workspace</option><option value="RECIPE">Specific recipe</option></select></label>
        {scope === "RECIPE" && <label className="field"><span>Recipe *</span><select required value={recipeId} onChange={event => setRecipeId(event.target.value)}><option value="">Select recipe</option>{recipes.filter(item => item.status !== "SUPERSEDED").map(item => <option key={item.recipeId} value={item.recipeId}>{item.name} · v{item.version}</option>)}</select></label>}
        <label className="field"><span>Process stage *</span><select value={stage} onChange={event => setStage(event.target.value as CrossContactStage)}>{STAGES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label className="field"><span>Potential transfer source *</span><select value={origin} onChange={event => setOrigin(event.target.value as CrossContactSource)}>{SOURCES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label className="field field--wide"><span>Location / equipment reference</span><input maxLength={160} value={location} onChange={event => setLocation(event.target.value)} placeholder="e.g. mixer 02, preparation bench, dry store" /></label>
        <label className="field field--wide"><span>Allergen scope *</span><select value={allergenScope} onChange={event => setAllergenScope(event.target.value as CrossContactAllergenScope)}><option value="SPECIFIC">Specific allergens</option><option value="ALL_ALLERGENS">All regulated allergens</option><option value="UNKNOWN">Not yet identified</option></select></label>
      </div>
      {allergenScope === "SPECIFIC" && <fieldset className="cross-contact-allergens"><legend>Affected allergens *</legend><div className="cross-contact-allergens__grid">{ALLERGENS.map(item => <label key={item.id}><input type="checkbox" checked={allergenIds.includes(item.id)} onChange={event => toggleAllergen(item.id, event.target.checked)} />{item.label}</label>)}</div></fieldset>}
      <div className="form-grid">
        <label className="field field--wide"><span>Potential transfer scenario *</span><textarea required minLength={10} maxLength={2000} rows={3} value={scenario} onChange={event => setScenario(event.target.value)} placeholder="Describe the situation and how transfer could occur. Do not infer a risk score." /></label>
        <label className="field field--wide"><span>Declared control measures</span><textarea maxLength={2000} rows={3} value={controlMeasures} onChange={event => setControlMeasures(event.target.value)} placeholder="Record the measures the establishment says it applies." /></label>
        <label className="field"><span>Responsible person</span><input maxLength={120} value={responsiblePerson} onChange={event => setResponsiblePerson(event.target.value)} /></label>
        <label className="field"><span>Review due date</span><input type="date" value={reviewDueAt} onChange={event => setReviewDueAt(event.target.value)} /></label>
        <label className="field field--wide"><span>Evidence / procedure reference</span><input maxLength={500} value={evidenceReference} onChange={event => setEvidenceReference(event.target.value)} placeholder="Document name, procedure code or local reference" /></label>
      </div>
      <p className="form-hint">Saving creates a new immutable DRAFT or REVIEW_REQUIRED revision. Activation requires declared controls, a responsible person, a review date and an explicit human review. No automatic risk score or safety assurance is generated.</p>
      {error && <div className="notice notice--error" role="alert">{error}</div>}
      <div className="form-actions"><button type="button" className="button button--quiet" onClick={onCancel} disabled={saving}>Cancel</button><button type="submit" className="button button--primary" disabled={saving || (scope === "RECIPE" && !recipeId) || (allergenScope === "SPECIFIC" && allergenIds.length === 0)}>{saving ? "Saving…" : "Save new revision"}</button></div>
    </form>
  </section>;
}
