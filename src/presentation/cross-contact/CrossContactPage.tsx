import { getCurrentOperatorId, requireOperatorRole } from "../../infrastructure/persistence/operator-session";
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
  reviseCrossContactRecord
} from "../../application/cross-contact/use-cases";
import type { CrossContactRepository, RecipeRepository } from "../../infrastructure/persistence";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import { RegistryToolbar } from "../registry/RegistryToolbar";
import { filterRegistryRecords, type RegistrySort } from "../registry/registry-utils";

const STAGES: { value: CrossContactStage; label: string }[] = [
  { value: "RECEIVING", label: "Receiving" },
  { value: "STORAGE", label: "Storage" },
  { value: "PREPARATION", label: "Preparation" },
  { value: "BAKING", label: "Baking" },
  { value: "DISPLAY", label: "Display" },
  { value: "SERVICE", label: "Service" },
  { value: "CLEANING", label: "Cleaning" },
  { value: "TRANSPORT", label: "Transport" }
];

const SOURCES: { value: CrossContactSource; label: string }[] = [
  { value: "SHARED_EQUIPMENT", label: "Shared equipment" },
  { value: "UTENSILS", label: "Utensils" },
  { value: "SURFACES", label: "Work surfaces" },
  { value: "STORAGE", label: "Storage" },
  { value: "HANDLING", label: "Handling" },
  { value: "AIRBORNE_DUST", label: "Airborne dust" },
  { value: "OTHER", label: "Other" }
];

const STATUS_LABELS: Record<CrossContactRevision["status"], string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  REVIEW_REQUIRED: "Review required",
  RETIRED: "Retired"
};

function latestRecords(rows: readonly CrossContactRevision[]): CrossContactRevision[] {
  const latest = new Map<string, CrossContactRevision>();
  for (const row of rows) {
    const current = latest.get(row.recordId);
    if (!current || row.version > current.version) latest.set(row.recordId, row);
  }
  return [...latest.values()];
}

export function CrossContactPage({
  records,
  recipes,
  repository,
  recipeRepository,
  onChanged
}: {
  records: CrossContactRevision[];
  recipes: RecipeRevision[];
  repository: CrossContactRepository;
  recipeRepository: RecipeRepository;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<CrossContactRevision | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmRetireId, setConfirmRetireId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState<RegistrySort>("name-asc");

  const current = useMemo(() => latestRecords(records), [records]);
  const filtered = useMemo(
    () =>
      filterRegistryRecords(current, {
        query,
        status,
        sort,
        getName: item => item.title,
        getStatus: item => item.status,
        getDate: item => item.createdAt,
        getSearchText: item => `${item.title} ${item.scenario} ${item.location ?? ""} ${item.stage} ${item.source}`
      }),
    [current, query, status, sort]
  );

  const activeFilter = Boolean(query.trim()) || status !== "ALL" || sort !== "name-asc";

  async function activate(record: CrossContactRevision) {
    if (busyId) return;
    setBusyId(record.id);
    setError(null);
    setNotice(null);
    try {
      requireOperatorRole("ADMIN", "REVIEWER");
      await activateCrossContactRecord(
        {
          sourceRevisionId: record.id,
          revisionId: crypto.randomUUID(),
          reviewerId: getCurrentOperatorId(),
          eventId: crypto.randomUUID(),
          reviewedAt: new Date().toISOString()
        },
        { crossContacts: repository, recipes: recipeRepository }
      );
      setNotice(`Cross-contact record "${record.title}" activated.`);
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cross-contact record could not be activated.");
    } finally {
      setBusyId(null);
    }
  }

  async function retire(record: CrossContactRevision) {
    if (busyId) return;
    setBusyId(record.id);
    setError(null);
    setNotice(null);
    try {
      requireOperatorRole("ADMIN", "REVIEWER");
      await retireCrossContactRecord(
        {
          sourceRevisionId: record.id,
          revisionId: crypto.randomUUID(),
          actorId: getCurrentOperatorId(),
          eventId: crypto.randomUUID(),
          retiredAt: new Date().toISOString()
        },
        { crossContacts: repository, recipes: recipeRepository }
      );
      setConfirmRetireId(null);
      setNotice(`Cross-contact record "${record.title}" retired. History preserved.`);
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cross-contact record could not be retired.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <header className="dossier-header">
        <div>
          <div className="dossier-header__eyebrow">FACILITY & LINE HAZARD REGISTER</div>
          <h1 className="dossier-header__title">Cross-contact register</h1>
          <p className="dossier-header__desc">
            Operator-maintained records of potential allergen transfer during handling, storage, preparation and service. Kept strictly separate from recipe composition calculations.
          </p>
        </div>
        <div className="dossier-header__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setEditing(null);
              setCreating(true);
            }}
          >
            + Add cross-contact record
          </button>
        </div>
      </header>

      <div className="hazard-banner" role="note">
        <strong>Boundary notice:</strong> This register records identified transfer situations and declared controls. It does not calculate risk, verify cleaning effectiveness, or certify that cross-contact has been prevented.
      </div>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {notice && <div className="notice notice--success" role="status">{notice}</div>}

      {(creating || editing) && (
        <CrossContactForm
          key={editing?.id ?? "new"}
          source={editing}
          recipes={recipes}
          repository={repository}
          recipeRepository={recipeRepository}
          onCancel={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            setNotice("Cross-contact revision saved.");
            onChanged();
          }}
        />
      )}

      <RegistryToolbar
        id="cross-contact-registry"
        query={query}
        onQueryChange={setQuery}
        status={status}
        statusOptions={[
          { value: "ALL", label: "All statuses" },
          { value: "ACTIVE", label: "Active" },
          { value: "REVIEW_REQUIRED", label: "Review required" },
          { value: "DRAFT", label: "Draft" },
          { value: "RETIRED", label: "Retired" }
        ]}
        onStatusChange={setStatus}
        sort={sort}
        onSortChange={setSort}
        facets={[
          { label: "Active", active: status === "ACTIVE", onClick: () => setStatus(status === "ACTIVE" ? "ALL" : "ACTIVE") },
          { label: "Needs review", active: status === "REVIEW_REQUIRED", onClick: () => setStatus(status === "REVIEW_REQUIRED" ? "ALL" : "REVIEW_REQUIRED") }
        ]}
        total={current.length}
        shown={filtered.length}
        active={activeFilter}
        onReset={() => {
          setQuery("");
          setStatus("ALL");
          setSort("name-asc");
        }}
      />

      {filtered.length === 0 ? (
        <div className="empty-dossier">
          <div className="empty-dossier__title">
            {current.length === 0 ? "No cross-contact records" : "No matching cross-contact records"}
          </div>
          <p className="empty-dossier__desc">
            {current.length === 0
              ? "Record a potential transfer route such as shared equipment, utensils, surfaces or storage. An empty register is not evidence that no cross-contact exists."
              : "Adjust your search or status filter to view other hazard records."}
          </p>
        </div>
      ) : (
        <div className="hazard-grid">
          {filtered.map(record => {
            const isRetired = record.status === "RETIRED";
            const confirmingRetire = confirmRetireId === record.id;
            const affectedAllergens =
              record.allergenScope === "UNKNOWN"
                ? "Not identified"
                : record.allergenScope === "ALL_ALLERGENS"
                  ? "All 14 regulated allergens"
                  : record.allergenIds.map(id => ALLERGENS.find(item => item.id === id)?.label ?? id).join(", ");

            return (
              <article className={`hazard-card ${isRetired ? "hazard-card--retired" : ""}`} key={record.id}>
                <div className="hazard-card__head">
                  <div>
                    <div className="dossier-header__eyebrow">
                      {record.stage.replaceAll("_", " ")} · {record.source.replaceAll("_", " ")}
                    </div>
                    <h3>{record.title}</h3>
                  </div>
                  <span className={`status-pill status-pill--${record.status.toLowerCase()}`}>
                    {STATUS_LABELS[record.status]}
                  </span>
                </div>

                <p style={{ fontSize: "14px", color: "var(--ink)" }}>{record.scenario}</p>

                <div className="hazard-card__meta">
                  <div>
                    <strong>Scope:</strong>{" "}
                    {record.scope === "WORKSPACE"
                      ? "Workspace-wide"
                      : `Recipe: ${recipes.find(item => item.recipeId === record.recipeId)?.name ?? "Unavailable recipe"}`}
                    {record.location ? ` · ${record.location}` : ""}
                  </div>
                  <div><strong>Affected allergens:</strong> {affectedAllergens}</div>
                  <div><strong>Declared controls:</strong> {record.controlMeasures || "Not recorded"}</div>
                  <div>
                    <strong>Responsible:</strong> {record.responsiblePerson || "Not assigned"} ·{" "}
                    <strong>Review due:</strong> {record.reviewDueAt || "Not scheduled"}
                  </div>
                  {record.evidenceReference && (
                    <div><strong>Evidence ref:</strong> {record.evidenceReference}</div>
                  )}
                  <div className="history-item__meta">
                    Revision v{record.version} · Created {record.createdAt.slice(0, 10)}
                    {record.reviewedAt ? ` · Reviewed ${record.reviewedAt.slice(0, 10)}` : ""}
                  </div>
                </div>

                {!isRetired && (
                  <div className="hazard-card__actions">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => {
                        setCreating(false);
                        setEditing(record);
                      }}
                    >
                      New revision
                    </button>
                    {(record.status === "DRAFT" || record.status === "REVIEW_REQUIRED") && (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        disabled={busyId !== null}
                        onClick={() => void activate(record)}
                      >
                        {busyId === record.id ? "Activating…" : "Review & activate"}
                      </button>
                    )}
                    {confirmingRetire ? (
                      <>
                        <button
                          type="button"
                          className="btn btn--danger btn--sm"
                          disabled={busyId !== null}
                          onClick={() => void retire(record)}
                        >
                          {busyId === record.id ? "Retiring…" : "Confirm retire"}
                        </button>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          disabled={busyId !== null}
                          onClick={() => setConfirmRetireId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        disabled={busyId !== null}
                        onClick={() => setConfirmRetireId(record.id)}
                      >
                        Retire
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

function CrossContactForm({
  source,
  recipes,
  repository,
  recipeRepository,
  onCancel,
  onSaved
}: {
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
  const [allergenScope, setAllergenScope] = useState<CrossContactAllergenScope>(source?.allergenScope ?? "SPECIFIC");
  const [allergenIds, setAllergenIds] = useState<AllergenId[]>(source?.allergenIds ? [...source.allergenIds] : []);
  const [scenario, setScenario] = useState(source?.scenario ?? "");
  const [controlMeasures, setControlMeasures] = useState(source?.controlMeasures ?? "");
  const [responsiblePerson, setResponsiblePerson] = useState(source?.responsiblePerson ?? "");
  const [reviewDueAt, setReviewDueAt] = useState(source?.reviewDueAt ?? "");
  const [evidenceReference, setEvidenceReference] = useState(source?.evidenceReference ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleAllergen(id: AllergenId, checked: boolean) {
    setAllergenIds(current =>
      checked ? (current.includes(id) ? current : [...current, id]) : current.filter(item => item !== id)
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const now = new Date().toISOString();
    const draft: Parameters<typeof reviseCrossContactRecord>[0]["draft"] = {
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
        await reviseCrossContactRecord(
          {
            sourceRevisionId: source.id,
            revisionId: crypto.randomUUID(),
            draft,
            actorId: getCurrentOperatorId(),
            eventId: crypto.randomUUID(),
            createdAt: now
          },
          { crossContacts: repository, recipes: recipeRepository }
        );
      } else {
        const revision: CrossContactRevision = {
          ...draft,
          id: crypto.randomUUID(),
          recordId: crypto.randomUUID(),
          version: 1,
          status: "DRAFT",
          createdAt: now
        };
        await createCrossContactRecord(
          {
            revision,
            actorId: getCurrentOperatorId(),
            eventId: crypto.randomUUID()
          },
          { crossContacts: repository, recipes: recipeRepository }
        );
      }
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cross-contact record could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-dossier" aria-labelledby="cross-contact-form-title">
      <div className="form-dossier__head">
        <div>
          <div className="dossier-header__eyebrow">{source ? `NEW REVISION · v${source.version + 1}` : "NEW HAZARD RECORD · VERSION 1"}</div>
          <h2 id="cross-contact-form-title">{source ? "Revise cross-contact record" : "Record a cross-contact situation"}</h2>
        </div>
        <button type="button" className="btn btn--quiet btn--sm" onClick={onCancel} disabled={saving}>Close</button>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field field--wide"><span>Record title *</span><input required minLength={3} maxLength={160} value={title} onChange={event => setTitle(event.target.value)} /></label>
          <label className="field"><span>Applies to *</span><select value={scope} onChange={event => setScope(event.target.value as CrossContactScope)}><option value="WORKSPACE">Entire workspace</option><option value="RECIPE">Specific recipe</option></select></label>
          {scope === "RECIPE" && (
            <label className="field">
              <span>Recipe *</span>
              <select required value={recipeId} onChange={event => setRecipeId(event.target.value)}>
                <option value="">Select recipe</option>
                {recipes.filter(item => item.status !== "SUPERSEDED").map(item => <option key={item.recipeId} value={item.recipeId}>{item.name} · v{item.version}</option>)}
              </select>
            </label>
          )}
          <label className="field"><span>Process stage *</span><select value={stage} onChange={event => setStage(event.target.value as CrossContactStage)}>{STAGES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className="field"><span>Potential transfer source *</span><select value={origin} onChange={event => setOrigin(event.target.value as CrossContactSource)}>{SOURCES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className="field field--wide"><span>Location / equipment reference</span><input maxLength={160} value={location} onChange={event => setLocation(event.target.value)} placeholder="e.g. mixer 02, preparation bench, dry store" /></label>
          <label className="field field--wide"><span>Allergen scope *</span><select value={allergenScope} onChange={event => setAllergenScope(event.target.value as CrossContactAllergenScope)}><option value="SPECIFIC">Specific allergens</option><option value="ALL_ALLERGENS">All regulated allergens</option><option value="UNKNOWN">Not yet identified</option></select></label>
        </div>

        {allergenScope === "SPECIFIC" && (
          <div className="form-subheading">
            <h3>Affected allergens *</h3>
            <div className="checkbox-grid" style={{ marginTop: "8px" }}>
              {ALLERGENS.map(item => (
                <label className="checkbox-item" key={item.id}>
                  <input type="checkbox" checked={allergenIds.includes(item.id)} onChange={event => toggleAllergen(item.id, event.target.checked)} />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="form-grid" style={{ marginTop: "14px" }}>
          <label className="field field--wide"><span>Potential transfer scenario *</span><textarea required minLength={10} maxLength={2000} rows={3} value={scenario} onChange={event => setScenario(event.target.value)} placeholder="Describe the situation and how transfer could occur. Do not infer a risk score." /></label>
          <label className="field field--wide"><span>Declared control measures</span><textarea maxLength={2000} rows={3} value={controlMeasures} onChange={event => setControlMeasures(event.target.value)} placeholder="Record the measures the establishment says it applies." /></label>
          <label className="field"><span>Responsible person</span><input maxLength={120} value={responsiblePerson} onChange={event => setResponsiblePerson(event.target.value)} /></label>
          <label className="field"><span>Review due date</span><input type="date" value={reviewDueAt} onChange={event => setReviewDueAt(event.target.value)} /></label>
          <label className="field field--wide"><span>Evidence / procedure reference</span><input maxLength={500} value={evidenceReference} onChange={event => setEvidenceReference(event.target.value)} placeholder="Document name, procedure code or local reference" /></label>
        </div>

        <p className="form-hint" style={{ marginTop: "10px" }}>
          Saving creates a new immutable DRAFT or REVIEW_REQUIRED revision. Activation requires declared controls, a responsible person, a review date and an explicit human review.
        </p>

        {error && <div className="notice notice--error" role="alert" style={{ marginTop: "12px" }}>{error}</div>}

        <div className="form-actions" style={{ marginTop: "14px" }}>
          <button type="button" className="btn btn--quiet" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving || (scope === "RECIPE" && !recipeId) || (allergenScope === "SPECIFIC" && allergenIds.length === 0)}>
            {saving ? "Saving…" : "Save new revision"}
          </button>
        </div>
      </form>
    </section>
  );
}
