import { clearOperatorSession, getCurrentOperatorId, getOperatorSession } from "./infrastructure/persistence/operator-session";
import { clearUnlockedVaultKey } from "./infrastructure/persistence/vault-keyring";
import { lockUnlockedWorkspaceDatabase } from "./infrastructure/persistence/vault-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ALLERGENS } from "./domain/allergens/catalog";
import type { CrossContactRevision } from "./domain/cross-contact/cross-contact";
import type { IngredientRevision } from "./domain/ingredients/ingredient";
import type { RecipeRevision } from "./domain/recipes/recipe";
import { calculateRecipeRevision } from "./application/recipes/create-use-cases";
import { submitRecipe } from "./application/recipes/review-use-cases";
import {
  CrossContactRepository,
  IngredientRepository,
  RecipeRepository
} from "./infrastructure/persistence";
import { CrossContactPage } from "./presentation/cross-contact/CrossContactPage";
import { DataManagementPage } from "./presentation/data/DataManagementPage";
import { ExportCenterPage } from "./presentation/exports/ExportCenterPage";
import { IngredientCreateForm } from "./presentation/ingredients/IngredientCreateForm";
import { IngredientRevisionForm } from "./presentation/ingredients/IngredientRevisionForm";
import { RecipeAllergenResults } from "./presentation/recipes/RecipeAllergenResults";
import { RecipeCreateForm } from "./presentation/recipes/RecipeCreateForm";
import { RecipeRevisionForm } from "./presentation/recipes/RecipeRevisionForm";
import { IngredientRecordDetails, RecipeRecordDetails } from "./presentation/records/RecordDetails";
import { RegistryToolbar } from "./presentation/registry/RegistryToolbar";
import { filterRegistryRecords, type RegistrySort } from "./presentation/registry/registry-utils";
import { ReviewQueue } from "./presentation/reviews/ReviewQueue";
import "./presentation/styles.css";

type RouteId = "overview" | "ingredients" | "recipes" | "reviews" | "cross-contact" | "exports" | "data";

const ROUTES: readonly RouteId[] = ["overview", "ingredients", "recipes", "reviews", "cross-contact", "exports", "data"];

function parseRoute(hash: string): RouteId {
  const clean = hash.replace(/^#\/?/, "");
  return (ROUTES as readonly string[]).includes(clean) ? (clean as RouteId) : "overview";
}

function listCurrentRecords<T extends { version: number }>(
  rows: readonly T[],
  getAggregateId: (row: T) => string
): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const key = getAggregateId(row);
    const current = latest.get(key);
    if (!current || row.version > current.version) latest.set(key, row);
  }
  return [...latest.values()];
}

function formatStatusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

function statusClass(status: string): string {
  return `status-pill status-pill--${status.toLowerCase()}`;
}

function formatDate(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(parsed));
}

function NavIcon({ route }: { route: RouteId }) {
  const common = {
    className: "rail-link__icon",
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true
  };
  switch (route) {
    case "overview":
      return <svg {...common}><rect x="3" y="3" width="6" height="6" rx="1" /><rect x="11" y="3" width="6" height="6" rx="1" /><rect x="3" y="11" width="6" height="6" rx="1" /><rect x="11" y="11" width="6" height="6" rx="1" /></svg>;
    case "reviews":
      return <svg {...common}><path d="M9 11l2 2 4-4" /><rect x="3" y="3" width="14" height="14" rx="2" /></svg>;
    case "ingredients":
      return <svg {...common}><path d="M5 4h10M5 9h10M5 14h6" /><circle cx="15" cy="14" r="2" /></svg>;
    case "recipes":
      return <svg {...common}><path d="M4 5h12v11H4z" /><path d="M7 3v4M13 3v4M7 10h6M7 13h4" /></svg>;
    case "cross-contact":
      return <svg {...common}><path d="M10 3l7 13H3L10 3z" /><path d="M10 8v4M10 14h.01" /></svg>;
    case "exports":
      return <svg {...common}><path d="M10 3v9m0 0l-3-3m3 3l3-3M4 15v2h12v-2" /></svg>;
    case "data":
      return <svg {...common}><ellipse cx="10" cy="5" rx="6" ry="2.5" /><path d="M4 5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5M4 10v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5" /></svg>;
  }
}

export function App({ database, securityDatabase }: { database: IDBDatabase; securityDatabase: IDBDatabase }) {
  const [route, setRoute] = useState<RouteId>(() => parseRoute(window.location.hash));
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [allIngredients, setAllIngredients] = useState<IngredientRevision[]>([]);
  const [allRecipes, setAllRecipes] = useState<RecipeRevision[]>([]);
  const [crossContacts, setCrossContacts] = useState<CrossContactRevision[]>([]);
  const [lockingWorkspace, setLockingWorkspace] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const currentOperator = getOperatorSession();

  const ingredientRepo = useMemo(() => new IngredientRepository(database), [database]);
  const recipeRepo = useMemo(() => new RecipeRepository(database), [database]);
  const crossContactRepo = useMemo(() => new CrossContactRepository(database), [database]);

  const loadAll = useCallback(async () => {
    setLoadState(current => (current === "ready" ? "ready" : "loading"));
    setLoadError(null);
    try {
      const [ingredients, recipes, hazards] = await Promise.all([
        ingredientRepo.listAll(),
        recipeRepo.listAll(),
        crossContactRepo.listAll()
      ]);
      setAllIngredients(ingredients);
      setAllRecipes(recipes);
      setCrossContacts(hazards);
      setLoadState("ready");
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not read local IndexedDB records.");
      setLoadState("error");
    }
  }, [ingredientRepo, recipeRepo, crossContactRepo]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRoute(window.location.hash));
      mainRef.current?.focus();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const currentIngredients = useMemo(
    () => listCurrentRecords(allIngredients, item => item.ingredientId),
    [allIngredients]
  );
  const currentRecipes = useMemo(
    () => listCurrentRecords(allRecipes, item => item.recipeId),
    [allRecipes]
  );
  const currentCrossContacts = useMemo(
    () => listCurrentRecords(crossContacts, item => item.recordId),
    [crossContacts]
  );

  const pendingIngredientReviews = useMemo(
    () => currentIngredients.filter(item => item.status === "UNVERIFIED"),
    [currentIngredients]
  );
  const pendingRecipeReviews = useMemo(
    () => currentRecipes.filter(item => item.status === "REVIEW_REQUIRED"),
    [currentRecipes]
  );
  const pendingReviewCount = pendingIngredientReviews.length + pendingRecipeReviews.length;

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Skip to main content</a>

      <header className="masthead">
        <a className="masthead__brand" href="#overview">
          <img className="masthead__mark" src="/allergenops-icon.svg" alt="" width="32" height="32" />
          <div className="masthead__titles">
            <span className="masthead__title">AllergenOps</span>
            <span className="masthead__subtitle">UK 14-Allergen Operational Ledger</span>
          </div>
        </a>
        <div className="masthead__meta">
          <span className="masthead__pill">OFFLINE · INDEXEDDB</span>
          <a
            href="#reviews"
            className={pendingReviewCount > 0 ? "masthead__action masthead__action--alert" : "masthead__action"}
          >
            {pendingReviewCount > 0 ? `${pendingReviewCount} pending review` : "Review queue clear"}
          </a>
          <a href="#data" className="masthead__action">Backup</a>
          <span className="masthead__pill" title={currentOperator?.role}>{currentOperator?.displayName ?? "Operator"}</span>
          {lockError && <span className="notice notice--error" role="alert">{lockError}</span>}
          <button
            type="button"
            className="masthead__action"
            disabled={lockingWorkspace}
            aria-busy={lockingWorkspace}
            onClick={async () => {
              if (lockingWorkspace) return;
              setLockingWorkspace(true);
              setLockError(null);
              try {
                await lockUnlockedWorkspaceDatabase();
                clearOperatorSession();
                clearUnlockedVaultKey();
                window.location.reload();
              } catch (cause) {
                setLockError(cause instanceof Error
                  ? `Workspace could not be safely locked: ${cause.message}`
                  : "Workspace could not be safely locked. Keep this session open and export an encrypted backup before retrying.");
                setLockingWorkspace(false);
              }
            }}
          >
            {lockingWorkspace ? "Locking workspace…" : "Lock session"}
          </button>
        </div>
      </header>

      <div className="workspace-shell">
        <aside className="ledger-rail" aria-label="Workspace navigation">
          <div className="rail-group">
            <div className="rail-group__label">Operations</div>
            <nav className="rail-nav">
              <a href="#overview" className={`rail-link ${route === "overview" ? "rail-link--active" : ""}`} aria-current={route === "overview" ? "page" : undefined}>
                <span className="rail-link__left"><NavIcon route="overview" /><span>Overview</span></span>
              </a>
              <a href="#reviews" className={`rail-link ${route === "reviews" ? "rail-link--active" : ""}`} aria-current={route === "reviews" ? "page" : undefined}>
                <span className="rail-link__left"><NavIcon route="reviews" /><span>Review queue</span></span>
                <span className={`rail-link__badge ${pendingReviewCount > 0 ? "rail-link__badge--alert" : ""}`}>
                  {pendingReviewCount}
                </span>
              </a>
            </nav>
          </div>

          <div className="rail-group">
            <div className="rail-group__label">Registers</div>
            <nav className="rail-nav">
              <a href="#ingredients" className={`rail-link ${route === "ingredients" ? "rail-link--active" : ""}`} aria-current={route === "ingredients" ? "page" : undefined}>
                <span className="rail-link__left"><NavIcon route="ingredients" /><span>Ingredients</span></span>
                <span className="rail-link__badge">{currentIngredients.length}</span>
              </a>
              <a href="#recipes" className={`rail-link ${route === "recipes" ? "rail-link--active" : ""}`} aria-current={route === "recipes" ? "page" : undefined}>
                <span className="rail-link__left"><NavIcon route="recipes" /><span>Recipes</span></span>
                <span className="rail-link__badge">{currentRecipes.length}</span>
              </a>
              <a href="#cross-contact" className={`rail-link ${route === "cross-contact" ? "rail-link--active" : ""}`} aria-current={route === "cross-contact" ? "page" : undefined}>
                <span className="rail-link__left"><NavIcon route="cross-contact" /><span>Cross-contact</span></span>
                <span className="rail-link__badge">{currentCrossContacts.filter(item => item.status === "ACTIVE").length}</span>
              </a>
            </nav>
          </div>

          <div className="rail-group">
            <div className="rail-group__label">Compliance & Data</div>
            <nav className="rail-nav">
              <a href="#exports" className={`rail-link ${route === "exports" ? "rail-link--active" : ""}`} aria-current={route === "exports" ? "page" : undefined}>
                <span className="rail-link__left"><NavIcon route="exports" /><span>Exports & print</span></span>
              </a>
              <a href="#data" className={`rail-link ${route === "data" ? "rail-link--active" : ""}`} aria-current={route === "data" ? "page" : undefined}>
                <span className="rail-link__left"><NavIcon route="data" /><span>Backup & restore</span></span>
              </a>
            </nav>
          </div>

          <div className="rail-footer">
            <strong>Operational scope</strong>
            Tracks supplier evidence and deterministic recipe composition. Not a certification or guarantee of allergen absence.
          </div>
        </aside>

        <main id="main-content" className="main-stage" ref={mainRef} tabIndex={-1}>
          {loadState === "loading" && (
            <div className="loading-dossier" role="status">
              <div className="empty-dossier__title">Loading local ledger…</div>
              <p className="empty-dossier__desc">Reading versioned ingredients, recipes, and cross-contact records from IndexedDB.</p>
            </div>
          )}

          {loadState === "error" && (
            <div className="error-dossier" role="alert">
              <div className="empty-dossier__title">Could not open local records</div>
              <p className="empty-dossier__desc">{loadError ?? "Unknown IndexedDB error."}</p>
              <button type="button" className="btn btn--primary" onClick={() => void loadAll()}>Retry</button>
            </div>
          )}

          {loadState === "ready" && route === "overview" && (
            <OverviewPage
              ingredients={currentIngredients}
              recipes={currentRecipes}
              crossContacts={currentCrossContacts}
            />
          )}

          {loadState === "ready" && route === "ingredients" && (
            <IngredientsPage
              currentIngredients={currentIngredients}
              allIngredients={allIngredients}
              currentRecipes={currentRecipes}
              ingredientRepo={ingredientRepo}
              recipeRepo={recipeRepo}
              onChanged={() => void loadAll()}
            />
          )}

          {loadState === "ready" && route === "recipes" && (
            <RecipesPage
              currentRecipes={currentRecipes}
              allRecipes={allRecipes}
              currentIngredients={currentIngredients}
              allIngredients={allIngredients}
              ingredientRepo={ingredientRepo}
              recipeRepo={recipeRepo}
              onChanged={() => void loadAll()}
            />
          )}

          {loadState === "ready" && route === "reviews" && (
            <ReviewQueue
              ingredients={currentIngredients}
              recipes={currentRecipes}
              allIngredients={allIngredients}
              ingredientRepository={ingredientRepo}
              recipeRepository={recipeRepo}
              onChanged={() => void loadAll()}
            />
          )}

          {loadState === "ready" && route === "cross-contact" && (
            <CrossContactPage
              records={crossContacts}
              recipes={currentRecipes}
              repository={crossContactRepo}
              recipeRepository={recipeRepo}
              onChanged={() => void loadAll()}
            />
          )}

          {loadState === "ready" && route === "exports" && (
            <ExportCenterPage
              ingredients={currentIngredients}
              recipes={currentRecipes}
              crossContacts={crossContacts}
            />
          )}

          {loadState === "ready" && route === "data" && (
            <DataManagementPage database={database} securityDatabase={securityDatabase} onRestored={() => void loadAll()} />
          )}
        </main>
      </div>
    </div>
  );
}

function OverviewPage({
  ingredients,
  recipes,
  crossContacts
}: {
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  crossContacts: CrossContactRevision[];
}) {
  const unverifiedIngredients = ingredients.filter(item => item.status === "UNVERIFIED").length;
  const reviewRequiredRecipes = recipes.filter(item => item.status === "REVIEW_REQUIRED").length;
  const totalPending = unverifiedIngredients + reviewRequiredRecipes;

  const verifiedIngredients = ingredients.filter(item => item.status === "VERIFIED").length;
  const approvedRecipes = recipes.filter(item => item.status === "APPROVED").length;
  const draftRecipes = recipes.filter(item => item.status === "DRAFT").length;

  const activeCrossContacts = crossContacts.filter(item => item.status === "ACTIVE").length;
  const retiredCrossContacts = crossContacts.filter(item => item.status === "RETIRED").length;

  const recentActivity = [
    ...ingredients.map(item => ({
      kind: "Ingredient" as const,
      id: item.id,
      name: item.name,
      version: item.version,
      status: item.status,
      createdAt: item.createdAt,
      href: "#ingredients"
    })),
    ...recipes.map(item => ({
      kind: "Recipe" as const,
      id: item.id,
      name: item.name,
      version: item.version,
      status: item.status,
      createdAt: item.createdAt,
      href: "#recipes"
    }))
  ]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 6);

  const flaggedAllergens = ALLERGENS.map(allergen => {
    const containsCount = recipes.filter(r =>
      r.calculatedAssertions.some(a => a.allergenId === allergen.id && a.state === "CONTAINS")
    ).length;
    const unknownCount = ingredients.filter(ing =>
      (ing.assertions.find(a => a.allergenId === allergen.id)?.state ?? "UNKNOWN") === "UNKNOWN"
    ).length;
    return { allergen, containsCount, unknownCount };
  }).filter(item => item.containsCount > 0 || item.unknownCount > 0);

  return (
    <>
      <header className="dossier-header">
        <div>
          <div className="dossier-header__eyebrow">OPERATIONAL READINESS · ENGLAND 14-ALLERGEN SCOPE</div>
          <h1 className="dossier-header__title">Compliance & Operations Overview</h1>
          <p className="dossier-header__desc">
            Live status of supplier ingredient evidence, deterministic recipe calculations, human review gates, and separate facility cross-contact records.
          </p>
        </div>
        <div className="dossier-header__actions">
          <a href="#ingredients" className="btn btn--secondary">Ingredients</a>
          <a href="#recipes" className="btn btn--secondary">Recipes</a>
          <a href="#exports" className="btn btn--primary">Exports & print</a>
        </div>
      </header>

      <section className="readiness-grid" aria-label="Operational readiness summary">
        <article className={`readiness-hero ${totalPending === 0 ? "readiness-hero--clear" : ""}`}>
          <div>
            <div className="readiness-card__eyebrow">Human Review Gate</div>
            <div className="readiness-stat">
              <span className="readiness-stat__value">{totalPending}</span>
              <span className="readiness-stat__label">
                {totalPending === 0 ? "All active revisions reviewed" : "Revisions awaiting human sign-off"}
              </span>
            </div>
          </div>
          <div className="readiness-list">
            <div className="readiness-row">
              <span>Unverified ingredients</span>
              <strong>{unverifiedIngredients}</strong>
            </div>
            <div className="readiness-row">
              <span>Recipes marked REVIEW_REQUIRED</span>
              <strong>{reviewRequiredRecipes}</strong>
            </div>
          </div>
          <div>
            <a href="#reviews" className={totalPending > 0 ? "btn btn--primary btn--sm" : "btn btn--secondary btn--sm"}>
              {totalPending > 0 ? "Open review queue" : "Inspect review queue"}
            </a>
          </div>
        </article>

        <article className="readiness-card">
          <div>
            <div className="readiness-card__eyebrow">Approved Baseline</div>
            <div className="readiness-stat">
              <span className="readiness-stat__value">{approvedRecipes}</span>
              <span className="readiness-stat__label">Approved recipes</span>
            </div>
          </div>
          <div className="readiness-list">
            <div className="readiness-row">
              <span>Verified ingredients</span>
              <strong>{verifiedIngredients} / {ingredients.length}</strong>
            </div>
            <div className="readiness-row">
              <span>Draft recipes (uncalculated)</span>
              <strong>{draftRecipes}</strong>
            </div>
          </div>
          <div>
            <a href="#recipes" className="btn btn--secondary btn--sm">Manage recipes</a>
          </div>
        </article>

        <article className="readiness-card">
          <div>
            <div className="readiness-card__eyebrow">Cross-Contact Boundary</div>
            <div className="readiness-stat">
              <span className="readiness-stat__value">{activeCrossContacts}</span>
              <span className="readiness-stat__label">Active facility hazards</span>
            </div>
          </div>
          <div className="readiness-list">
            <div className="readiness-row">
              <span>Retired hazard records</span>
              <strong>{retiredCrossContacts}</strong>
            </div>
            <div className="readiness-row">
              <span>Tracked separately from composition</span>
              <strong>YES</strong>
            </div>
          </div>
          <div>
            <a href="#cross-contact" className="btn btn--secondary btn--sm">Open hazard register</a>
          </div>
        </article>
      </section>

      {flaggedAllergens.length > 0 && (
        <section className="section-block" aria-labelledby="overview-allergens-heading">
          <div className="section-block__head">
            <h2 id="overview-allergens-heading" className="section-block__title">14-Allergen Signal Summary</h2>
            <span className="section-block__sub">Categories with active CONTAINS recipes or UNKNOWN ingredient assertions</span>
          </div>
          <div className="assertion-list">
            {flaggedAllergens.map(({ allergen, containsCount, unknownCount }) => (
              <div className="assertion-row" key={allergen.id}>
                <strong>{allergen.label}</strong>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {containsCount > 0 && (
                    <span className="allergen-state allergen-state--contains">■ {containsCount} recipes</span>
                  )}
                  {unknownCount > 0 && (
                    <span className="allergen-state allergen-state--unknown">? {unknownCount} unknown</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section-block" aria-labelledby="overview-recent-heading">
        <div className="section-block__head">
          <h2 id="overview-recent-heading" className="section-block__title">Recent Versioned Records</h2>
          <span className="section-block__sub">Latest immutable revisions recorded in local IndexedDB</span>
        </div>

        {recentActivity.length === 0 ? (
          <div className="empty-dossier">
            <div className="empty-dossier__title">No ingredient or recipe revisions yet</div>
            <p className="empty-dossier__desc">
              Start by recording your first supplier ingredient and its 14 regulated allergen assertions, then compose recipes from verified revisions.
            </p>
            <a href="#ingredients" className="btn btn--primary">Add first ingredient</a>
          </div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Record name</th>
                  <th>Revision</th>
                  <th>Status</th>
                  <th>Recorded</th>
                  <th style={{ textAlign: "right" }}>Register</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.map(item => (
                  <tr key={`${item.kind}-${item.id}`}>
                    <td className="ledger-table__mono">{item.kind}</td>
                    <td><span className="ledger-table__primary">{item.name}</span></td>
                    <td className="ledger-table__mono">v{item.version}</td>
                    <td><span className={statusClass(item.status)}>{formatStatusLabel(item.status)}</span></td>
                    <td className="ledger-table__mono">{formatDate(item.createdAt)}</td>
                    <td style={{ textAlign: "right" }}>
                      <a href={item.href} className="btn btn--quiet btn--sm">Open</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function IngredientsPage({
  currentIngredients,
  allIngredients,
  currentRecipes,
  ingredientRepo,
  recipeRepo,
  onChanged
}: {
  currentIngredients: IngredientRevision[];
  allIngredients: IngredientRevision[];
  currentRecipes: RecipeRevision[];
  ingredientRepo: IngredientRepository;
  recipeRepo: RecipeRepository;
  onChanged: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [revising, setRevising] = useState<IngredientRevision | null>(null);
  const [inspectingId, setInspectingId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState<RegistrySort>("name-asc");

  const filtered = useMemo(
    () =>
      filterRegistryRecords(
        currentIngredients,
        {
          query,
          status,
          sort,
          getName: item => item.name,
          getStatus: item => item.status,
          getDate: item => item.createdAt,
          getSearchText: item => `${item.name} ${item.brand ?? ""} ${item.supplierName ?? ""} ${item.supplierReference ?? ""}`
        }
      ),
    [currentIngredients, query, status, sort]
  );

  const inspected = inspectingId ? currentIngredients.find(item => item.id === inspectingId) ?? null : null;
  const activeFilter = Boolean(query.trim()) || status !== "ALL" || sort !== "name-asc";

  return (
    <>
      <header className="dossier-header">
        <div>
          <div className="dossier-header__eyebrow">SUPPLIER EVIDENCE REGISTER</div>
          <h1 className="dossier-header__title">Ingredients</h1>
          <p className="dossier-header__desc">
            Immutable ingredient revisions with 14-allergen assertions and supplier evidence references. Revising an ingredient propagates REVIEW_REQUIRED to dependent recipes.
          </p>
        </div>
        <div className="dossier-header__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setRevising(null);
              setInspectingId(null);
              setCreating(true);
            }}
          >
            + Add ingredient
          </button>
        </div>
      </header>

      {creating && (
        <IngredientCreateForm
          repository={ingredientRepo}
          onCancel={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            onChanged();
          }}
        />
      )}

      {revising && (
        <IngredientRevisionForm
          ingredient={revising}
          recipeRevisions={currentRecipes}
          ingredients={ingredientRepo}
          recipes={recipeRepo}
          onCancel={() => setRevising(null)}
          onSaved={() => {
            setRevising(null);
            onChanged();
          }}
        />
      )}

      {inspected && (
        <div className="section-block">
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => setInspectingId(null)}>
              Close dossier
            </button>
          </div>
          <IngredientRecordDetails
            ingredient={inspected}
            revisions={allIngredients.filter(item => item.ingredientId === inspected.ingredientId)}
          />
        </div>
      )}

      <RegistryToolbar
        id="ingredient-registry"
        query={query}
        onQueryChange={setQuery}
        status={status}
        statusOptions={[
          { value: "ALL", label: "All statuses" },
          { value: "VERIFIED", label: "Verified" },
          { value: "UNVERIFIED", label: "Unverified" },
          { value: "REJECTED", label: "Rejected" },
          { value: "ARCHIVED", label: "Archived" }
        ]}
        onStatusChange={setStatus}
        sort={sort}
        onSortChange={setSort}
        facets={[
          { label: "Needs review", active: status === "UNVERIFIED", onClick: () => setStatus(status === "UNVERIFIED" ? "ALL" : "UNVERIFIED") },
          { label: "Verified only", active: status === "VERIFIED", onClick: () => setStatus(status === "VERIFIED" ? "ALL" : "VERIFIED") }
        ]}
        total={currentIngredients.length}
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
            {currentIngredients.length === 0 ? "No ingredients recorded" : "No matching ingredients"}
          </div>
          <p className="empty-dossier__desc">
            {currentIngredients.length === 0
              ? "Add your first supplier ingredient to establish a traceable allergen evidence baseline."
              : "Adjust your search terms or status filter to view other ingredient revisions."}
          </p>
        </div>
      ) : (
        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Ingredient</th>
                <th>Supplier & reference</th>
                <th>Revision</th>
                <th>Status</th>
                <th>Recorded</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => {
                const isSelected = inspectingId === item.id;
                return (
                  <tr key={item.id} className={isSelected ? "ledger-row--selected" : undefined}>
                    <td>
                      <span className="ledger-table__primary">{item.name}</span>
                      {item.brand && <span className="ledger-table__sub">{item.brand}</span>}
                    </td>
                    <td>
                      <span className="ledger-table__primary">{item.supplierName ?? "—"}</span>
                      {item.supplierReference && <span className="ledger-table__sub">{item.supplierReference}</span>}
                    </td>
                    <td className="ledger-table__mono">v{item.version}</td>
                    <td><span className={statusClass(item.status)}>{formatStatusLabel(item.status)}</span></td>
                    <td className="ledger-table__mono">{formatDate(item.createdAt)}</td>
                    <td>
                      <div className="ledger-table__actions">
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => setInspectingId(isSelected ? null : item.id)}
                        >
                          {isSelected ? "Hide dossier" : "Details & history"}
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => {
                            setCreating(false);
                            setInspectingId(null);
                            setRevising(item);
                          }}
                        >
                          Revise
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function RecipesPage({
  currentRecipes,
  allRecipes,
  currentIngredients,
  allIngredients,
  ingredientRepo,
  recipeRepo,
  onChanged
}: {
  currentRecipes: RecipeRevision[];
  allRecipes: RecipeRevision[];
  currentIngredients: IngredientRevision[];
  allIngredients: IngredientRevision[];
  ingredientRepo: IngredientRepository;
  recipeRepo: RecipeRepository;
  onChanged: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [revising, setRevising] = useState<RecipeRevision | null>(null);
  const [viewingResultsId, setViewingResultsId] = useState<string | null>(null);
  const [inspectingId, setInspectingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState<RegistrySort>("name-asc");

  const filtered = useMemo(
    () =>
      filterRegistryRecords(
        currentRecipes,
        {
          query,
          status,
          sort,
          getName: item => item.name,
          getStatus: item => item.status,
          getDate: item => item.createdAt,
          getSearchText: item => `${item.name} ${item.status}`
        }
      ),
    [currentRecipes, query, status, sort]
  );

  const resultsRecipe = viewingResultsId ? currentRecipes.find(item => item.id === viewingResultsId) ?? null : null;
  const inspectedRecipe = inspectingId ? currentRecipes.find(item => item.id === inspectingId) ?? null : null;
  const activeFilter = Boolean(query.trim()) || status !== "ALL" || sort !== "name-asc";

  async function handleCalculate(recipe: RecipeRevision) {
    setBusyId(recipe.id);
    setActionError(null);
    try {
      const nextId = crypto.randomUUID();
      await calculateRecipeRevision(
        {
          revisionId: recipe.id,
          newRevisionId: nextId,
          actorId: getCurrentOperatorId(),
          eventId: crypto.randomUUID(),
          calculatedAt: new Date().toISOString()
        },
        { ingredients: ingredientRepo, recipes: recipeRepo }
      );
      setViewingResultsId(nextId);
      onChanged();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not calculate recipe allergens.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitForReview(recipe: RecipeRevision) {
    setBusyId(recipe.id);
    setActionError(null);
    try {
      await submitRecipe(
        {
          revisionId: recipe.id,
          actor: { reviewerId: getCurrentOperatorId(), reviewedAt: new Date().toISOString() },
          eventId: crypto.randomUUID()
        },
        { ingredients: ingredientRepo, recipes: recipeRepo }
      );
      onChanged();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not submit recipe for review.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <header className="dossier-header">
        <div>
          <div className="dossier-header__eyebrow">DETERMINISTIC COMPOSITION REGISTER</div>
          <h1 className="dossier-header__title">Recipes</h1>
          <p className="dossier-header__desc">
            Compose versioned recipes from ingredient revisions and approved sub-recipes. Calculating allergens creates an immutable snapshot ready for human review.
          </p>
        </div>
        <div className="dossier-header__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setRevising(null);
              setViewingResultsId(null);
              setInspectingId(null);
              setCreating(true);
            }}
          >
            + Create recipe
          </button>
        </div>
      </header>

      {actionError && (
        <div className="notice notice--error" role="alert">
          <strong>Action failed</strong>
          <span>{actionError}</span>
        </div>
      )}

      {creating && (
        <RecipeCreateForm
          ingredients={currentIngredients}
          recipes={currentRecipes}
          ingredientRepository={ingredientRepo}
          recipeRepository={recipeRepo}
          onCancel={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            onChanged();
          }}
        />
      )}

      {revising && (
        <RecipeRevisionForm
          source={revising}
          ingredients={currentIngredients}
          recipes={currentRecipes}
          ingredientRepository={ingredientRepo}
          recipeRepository={recipeRepo}
          onCancel={() => setRevising(null)}
          onSaved={() => {
            setRevising(null);
            onChanged();
          }}
        />
      )}

      {resultsRecipe && (
        <div className="section-block">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="section-block__sub">Inspecting calculated matrix for {resultsRecipe.name} · v{resultsRecipe.version}</span>
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => setViewingResultsId(null)}>
              Close matrix
            </button>
          </div>
          <RecipeAllergenResults recipe={resultsRecipe} ingredients={allIngredients} />
        </div>
      )}

      {inspectedRecipe && (
        <div className="section-block">
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => setInspectingId(null)}>
              Close dossier
            </button>
          </div>
          <RecipeRecordDetails
            recipe={inspectedRecipe}
            revisions={allRecipes.filter(item => item.recipeId === inspectedRecipe.recipeId)}
            ingredients={allIngredients}
          />
        </div>
      )}

      <RegistryToolbar
        id="recipe-registry"
        query={query}
        onQueryChange={setQuery}
        status={status}
        statusOptions={[
          { value: "ALL", label: "All statuses" },
          { value: "APPROVED", label: "Approved" },
          { value: "REVIEW_REQUIRED", label: "Review required" },
          { value: "DRAFT", label: "Draft" },
          { value: "REJECTED", label: "Rejected" },
          { value: "SUPERSEDED", label: "Superseded" }
        ]}
        onStatusChange={setStatus}
        sort={sort}
        onSortChange={setSort}
        facets={[
          { label: "Approved", active: status === "APPROVED", onClick: () => setStatus(status === "APPROVED" ? "ALL" : "APPROVED") },
          { label: "Review required", active: status === "REVIEW_REQUIRED", onClick: () => setStatus(status === "REVIEW_REQUIRED" ? "ALL" : "REVIEW_REQUIRED") },
          { label: "Drafts", active: status === "DRAFT", onClick: () => setStatus(status === "DRAFT" ? "ALL" : "DRAFT") }
        ]}
        total={currentRecipes.length}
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
            {currentRecipes.length === 0 ? "No recipes created yet" : "No matching recipes"}
          </div>
          <p className="empty-dossier__desc">
            {currentRecipes.length === 0
              ? "Create your first recipe from recorded ingredients to calculate its deterministic 14-allergen profile."
              : "Adjust your search or status filter to view other recipe revisions."}
          </p>
        </div>
      ) : (
        <div className="ledger-table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Recipe</th>
                <th>Components</th>
                <th>Revision</th>
                <th>Status</th>
                <th>Recorded</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => {
                const isSelected = viewingResultsId === item.id || inspectingId === item.id;
                const isBusy = busyId === item.id;
                return (
                  <tr key={item.id} className={isSelected ? "ledger-row--selected" : undefined}>
                    <td>
                      <span className="ledger-table__primary">{item.name}</span>
                      <span className="ledger-table__sub">
                        {item.calculatedAssertions.length > 0 ? "Calculated snapshot available" : "Uncalculated draft"}
                      </span>
                    </td>
                    <td className="ledger-table__mono">{item.lines.length} lines</td>
                    <td className="ledger-table__mono">v{item.version}</td>
                    <td><span className={statusClass(item.status)}>{formatStatusLabel(item.status)}</span></td>
                    <td className="ledger-table__mono">{formatDate(item.createdAt)}</td>
                    <td>
                      <div className="ledger-table__actions">
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setInspectingId(null);
                            setViewingResultsId(viewingResultsId === item.id ? null : item.id);
                          }}
                        >
                          {viewingResultsId === item.id ? "Hide matrix" : "View results"}
                        </button>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setViewingResultsId(null);
                            setInspectingId(inspectingId === item.id ? null : item.id);
                          }}
                        >
                          {inspectingId === item.id ? "Hide dossier" : "Details & history"}
                        </button>
                        {item.status === "DRAFT" && item.calculatedAssertions.length === 0 && (
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            disabled={isBusy}
                            onClick={() => void handleCalculate(item)}
                          >
                            {isBusy ? "Calculating…" : "Calculate"}
                          </button>
                        )}
                        {item.status === "DRAFT" && item.calculatedAssertions.length > 0 && (
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            disabled={isBusy}
                            onClick={() => void handleSubmitForReview(item)}
                          >
                            {isBusy ? "Submitting…" : "Submit review"}
                          </button>
                        )}
                        {item.status !== "REVIEW_REQUIRED" && item.status !== "SUPERSEDED" && (
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={() => {
                              setCreating(false);
                              setViewingResultsId(null);
                              setInspectingId(null);
                              setRevising(item);
                            }}
                          >
                            New revision
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default App;
