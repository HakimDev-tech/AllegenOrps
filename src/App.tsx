import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { IngredientRevision } from "./domain/ingredients/ingredient";
import type { RecipeRevision } from "./domain/recipes/recipe";
import { isCurrentCalculationSnapshot } from "./presentation/recipes/calculation-snapshot";
import type { CrossContactRevision } from "./domain/cross-contact/cross-contact";
import { CrossContactRepository, IngredientRepository, RecipeRepository } from "./infrastructure/persistence";
import { IngredientCreateForm } from "./presentation/ingredients/IngredientCreateForm";
import { IngredientRevisionForm } from "./presentation/ingredients/IngredientRevisionForm";
import { RecipeCreateForm } from "./presentation/recipes/RecipeCreateForm";
import { RecipeRevisionForm } from "./presentation/recipes/RecipeRevisionForm";
import { RecipeAllergenResults } from "./presentation/recipes/RecipeAllergenResults";
import { calculateRecipeRevision } from "./application/recipes/create-use-cases";
import { submitRecipe } from "./application/recipes/review-use-cases";
import { ReviewQueue } from "./presentation/reviews/ReviewQueue";
import { DataManagementPage } from "./presentation/data/DataManagementPage";
import { SettingsPage } from "./presentation/settings/SettingsPage";
import { readWorkspacePreferences, saveWorkspacePreferences, type WorkspacePreferences, type WorkspaceStartPage } from "./presentation/settings/workspace-preferences";
import { CrossContactPage } from "./presentation/cross-contact/CrossContactPage";
import { ExportCenterPage } from "./presentation/exports/ExportCenterPage";
import { RegistryToolbar } from "./presentation/registry/RegistryToolbar";
import { filterRegistryRecords, type RegistrySort } from "./presentation/registry/registry-utils";
import { IngredientRecordDetails, RecipeRecordDetails } from "./presentation/records/RecordDetails";
import "./presentation/styles.css";
import "./presentation/shell.css";
import "./presentation/overview.css";
import "./presentation/ingredient-register.css";
import "./presentation/recipe-register.css";
import "./presentation/cross-contact/cross-contact-register.css";
import "./presentation/exports/export-center.css";
import "./presentation/data/data-management.css";
import "./presentation/settings/settings.css";

type Page = WorkspaceStartPage | "settings";
type LoadState = "loading" | "ready" | "error";
interface AppProps { database: IDBDatabase }

function pageFromHash(defaultPage: WorkspaceStartPage): Page {
  const path = window.location.hash.replace(/^#\/?/, "");
  return path === "overview" || path === "ingredients" || path === "recipes" || path === "reviews" || path === "cross-contact" || path === "exports" || path === "data" || path === "settings" ? path : defaultPage;
}
function latestByAggregate<T extends { version: number }>(rows: readonly T[], getKey: (row: T) => string): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const key = getKey(row);
    const current = latest.get(key);
    if (!current || row.version > current.version) latest.set(key, row);
  }
  return [...latest.values()].sort((a, b) => getKey(a).localeCompare(getKey(b)));
}
function StatusPill({ status }: { status: string }) {
  const tone = status === "APPROVED" || status === "VERIFIED" ? "positive" : status === "REJECTED" ? "negative" : status === "REVIEW_REQUIRED" ? "warning" : "neutral";
  return <span className={"status-pill status-pill--" + tone}>{status.replaceAll("_", " ")}</span>;
}
function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div></div>;
}
function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><span className="empty-state__mark" aria-hidden="true">＋</span><h3>{title}</h3><p>{detail}</p></div>;
}
function NavigationIcon({ page }: { page: Page }) {
  return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {page === "overview" && <><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></>}
    {page === "ingredients" && <><path d="m12 3 8.5 4.5L12 12 3.5 7.5 12 3Z" /><path d="m3.5 12 8.5 4.5 8.5-4.5" /><path d="m3.5 16.5 8.5 4.5 8.5-4.5" /></>}
    {page === "recipes" && <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5v-12Z" /><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20" /><path d="M8 7h8M8 10h6" /></>}
    {page === "reviews" && <><path d="M8 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3" /><rect x="8" y="2.5" width="8" height="4" rx="1.5" /><path d="m8 13 2.5 2.5L16.5 10" /></>}
    {page === "cross-contact" && <><path d="M7 7h13l-3-3M20 7l-3 3" /><path d="M17 17H4l3 3M4 17l3-3" /></>}
    {page === "exports" && <><path d="M12 3v12m-4-4 4 4 4-4" /><path d="M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>}
    {page === "data" && <><ellipse cx="12" cy="5" rx="8.5" ry="3" /><path d="M3.5 5v7c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3V5" /><path d="M3.5 12v7c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3v-7" /></>}
    {page === "settings" && <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.08-.02a1.7 1.7 0 0 0-1.72.48l-.06.06h-3.4l-.04-.08a1.7 1.7 0 0 0-1.48-1.02 1.7 1.7 0 0 0-.7.08l-.08.02-1.7-2.94.06-.06A1.7 1.7 0 0 0 8.6 15l-.02-.08-2.55-2.2v-1.44l2.55-2.2.02-.08a1.7 1.7 0 0 0-.34-1.88l-.06-.06 1.7-2.94.08.02a1.7 1.7 0 0 0 1.72-.48l.06-.06h3.4l.04.08a1.7 1.7 0 0 0 1.48 1.02 1.7 1.7 0 0 0 .7-.08l.08-.02 1.7 2.94-.06.06A1.7 1.7 0 0 0 19.4 9l.02.08 2.55 2.2v1.44l-2.55 2.2Z" /></>}
  </svg>;
}
function App({ database }: AppProps) {
  const [preferences, setPreferences] = useState<WorkspacePreferences>(readWorkspacePreferences);
  const repositories = useMemo(() => ({ ingredients: new IngredientRepository(database), recipes: new RecipeRepository(database), crossContacts: new CrossContactRepository(database) }), [database]);
  const [page, setPage] = useState<Page>(() => pageFromHash(preferences.startPage));
  const mainPanelRef = useRef<HTMLElement | null>(null);
  const previousPageRef = useRef(page);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [ingredients, setIngredients] = useState<IngredientRevision[]>([]);
  const [recipes, setRecipes] = useState<RecipeRevision[]>([]);
  const [crossContactRows, setCrossContactRows] = useState<CrossContactRevision[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showIngredientForm, setShowIngredientForm] = useState(false);
  const [revisionTarget, setRevisionTarget] = useState<IngredientRevision | null>(null);
  const [showRecipeForm, setShowRecipeForm] = useState(false);
  const [recipeRevisionTarget, setRecipeRevisionTarget] = useState<RecipeRevision | null>(null);
  const [calculatingRecipeId, setCalculatingRecipeId] = useState<string | null>(null);
  const [submittingRecipeId, setSubmittingRecipeId] = useState<string | null>(null);
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);
  const [expandedRecipeDetailsId, setExpandedRecipeDetailsId] = useState<string | null>(null);
  const [expandedIngredientDetailsId, setExpandedIngredientDetailsId] = useState<string | null>(null);
  const [recipeActionError, setRecipeActionError] = useState<string | null>(null);
  const [calculationNotice, setCalculationNotice] = useState<{ name: string; version: number; unresolvedIds: readonly string[] } | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash(preferences.startPage));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [preferences.startPage]);
  useEffect(() => {
    if (previousPageRef.current !== page) {
      mainPanelRef.current?.focus();
      previousPageRef.current = page;
    }
  }, [page]);

  useEffect(() => {
    let active = true;
    // Keep the current page mounted during background refreshes. Switching to
    // "loading" after the first successful load unmounts page-local state and
    // drops success notices (notably the workspace-restore confirmation).
    setLoadState(current => current === "ready" ? "ready" : "loading");
    Promise.all([repositories.ingredients.listAll(), repositories.recipes.listAll(), repositories.crossContacts.listAll()])
      .then(([ingredientRows, recipeRows, crossContactRecords]) => {
        if (!active) return;
        setIngredients(ingredientRows); setRecipes(recipeRows); setCrossContactRows(crossContactRecords); setError(null); setLoadState("ready");
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "The local database could not be read.");
        setLoadState("error");
      });
    return () => { active = false; };
  }, [repositories, refreshKey]);

  const currentIngredients = useMemo(() => latestByAggregate(ingredients, item => item.ingredientId), [ingredients]);
  const currentRecipes = useMemo(() => latestByAggregate(recipes, item => item.recipeId), [recipes]);
  const currentCrossContacts = useMemo(() => latestByAggregate(crossContactRows, item => item.recordId), [crossContactRows]);
  const pendingIngredients = currentIngredients.filter(item => item.status === "UNVERIFIED" || item.status === "REVIEW_REQUIRED");
  const pendingRecipes = currentRecipes.filter(item => item.status === "REVIEW_REQUIRED");
  const pendingCrossContacts = currentCrossContacts.filter(item => item.status === "DRAFT" || item.status === "REVIEW_REQUIRED");
  async function handleCalculateRecipe(recipe: RecipeRevision) {
    if (calculatingRecipeId) return;
    setCalculatingRecipeId(recipe.id);
    setRecipeActionError(null);
    setActionNotice(null);
    setCalculationNotice(null);
    try {
      const result = await calculateRecipeRevision({
        revisionId: recipe.id,
        newRevisionId: crypto.randomUUID(),
        actorId: preferences.operatorLabel,
        eventId: crypto.randomUUID(),
        calculatedAt: new Date().toISOString()
      }, repositories);
      setExpandedRecipeId(result.revision.id);
      setCalculationNotice({
        name: result.revision.name,
        version: result.revision.version,
        unresolvedIds: result.unresolvedDependencyIds
      });
      setActionNotice(`Allergen calculation saved for ${result.revision.name} · v${result.revision.version}.`);
      setRefreshKey(value => value + 1);
    } catch (cause) {
      setRecipeActionError(cause instanceof Error ? cause.message : "The allergen calculation could not be saved.");
    } finally {
      setCalculatingRecipeId(null);
    }
  }

  async function handleSubmitRecipe(recipe: RecipeRevision) {
    if (submittingRecipeId) return;
    setSubmittingRecipeId(recipe.id);
    setRecipeActionError(null);
    setActionNotice(null);
    try {
      await submitRecipe({
        revisionId: recipe.id,
        actor: { reviewerId: preferences.operatorLabel, reviewedAt: new Date().toISOString() },
        eventId: crypto.randomUUID()
      }, repositories);
      setActionNotice(`Recipe "${recipe.name}" submitted for human review.`);
      setRefreshKey(value => value + 1);
    } catch (cause) {
      setRecipeActionError(cause instanceof Error ? cause.message : "The recipe could not be submitted for review.");
    } finally {
      setSubmittingRecipeId(null);
    }
  }

  const navigation: { id: Page; label: string; number?: number }[] = [
    { id: "overview", label: "Operational brief" },
    { id: "ingredients", label: "Ingredient register", number: currentIngredients.length },
    { id: "recipes", label: "Recipe dossiers", number: currentRecipes.length },
    { id: "reviews", label: "Human review queue", number: pendingIngredients.length + pendingRecipes.length },
    { id: "cross-contact", label: "Cross-contact register", number: currentCrossContacts.length },
    { id: "exports", label: "Export dispatch" },
    { id: "data", label: "Local vault" },
    { id: "settings", label: "Workspace standards" }
  ];
  const navigationGroups = [
    { number: "01", label: "CONTROL ROOM", ids: ["overview", "reviews"] },
    { number: "02", label: "FORMULATION RECORDS", ids: ["ingredients", "recipes"] },
    { number: "03", label: "OPERATIONAL RISK", ids: ["cross-contact"] },
    { number: "04", label: "ARCHIVE & OUTPUT", ids: ["exports", "data", "settings"] }
  ];

  return <div className="app-frame folio-app" data-density={preferences.density} data-load-state={loadState}>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className="sidebar folio-spine">
      <a className="brand folio-brand" href="#/overview" aria-label="AllergenOps — operational brief">
        <span className="brand__symbol"><img src="/brand/allergenops-mark.svg" alt="" /></span>
        <span className="brand__wordmark">AllergenOps<small>CHAIN OF CUSTODY / 01</small></span>
      </a>
      <div className="folio-spine__rule"><span>OPERATIONAL INDEX</span><span>ED. 01</span></div>
      <nav className="primary-nav folio-nav" aria-label="Main navigation">
        {navigationGroups.map(group => <section className="nav-chapter" key={group.number} aria-label={group.label}>
          <div className="nav-chapter__label"><span>{group.number}</span><span>{group.label}</span></div>
          {navigation.filter(item => group.ids.includes(item.id)).map(item => <a key={item.id} href={"#/" + item.id} className={page === item.id ? "nav-link nav-link--active" : "nav-link"} aria-current={page === item.id ? "page" : undefined}>
            <NavigationIcon page={item.id} /><span>{item.label}</span>{item.number !== undefined && <span className="nav-count">{item.number}</span>}
          </a>)}
        </section>)}
      </nav>
      <div className="sidebar__footer folio-vault" data-state={loadState}>
        <div className="folio-vault__heading"><span>LOCAL VAULT</span><span className="folio-vault__index">L-01</span></div>
        <div className="local-indicator"><span />{loadState === "ready" ? "DATABASE CONNECTED" : loadState === "error" ? "DATABASE UNAVAILABLE" : "CHECKING DATABASE"}</div>
        <p>Offline-first workspace.<br />Records remain on this device.</p>
        <div className="folio-vault__foot"><span>STORAGE</span><strong>INDEXEDDB</strong></div>
        <span className="sidebar__version">ALLERGENOPS · LOCAL EDITION</span>
      </div>
    </aside>
    <main ref={mainPanelRef} id="main-content" className="main-panel" tabIndex={-1}>
      <header className="topbar folio-topbar">
        <div className="breadcrumb"><span>ALLERGENOPS</span><span className="breadcrumb__slash">/</span><span>FOLIO {navigation.findIndex(item => item.id === page) + 1 < 10 ? "0" : ""}{navigation.findIndex(item => item.id === page) + 1}</span><span className="breadcrumb__slash">/</span><strong>{navigation.find(item => item.id === page)?.label}</strong></div>
        <div className="topbar__right"><span className="environment-tag">LOCAL ONLY</span><span className="avatar" aria-label="Local operator">OP</span></div>
      </header>
      <div className="page-content" data-page={page}>
        {actionNotice && <div className="notice notice--success action-notice" role="status" aria-live="polite"><span>{actionNotice}</span><button type="button" className="button button--quiet" onClick={() => setActionNotice(null)} aria-label="Dismiss notification">Dismiss</button></div>}
        {loadState === "loading" && <div className="notice notice--info" role="status">Loading local records…</div>}
        {loadState === "error" && <div className="notice notice--error" role="alert"><strong>Could not load workspace data.</strong><span>{error}</span><button type="button" className="button button--quiet" onClick={() => setRefreshKey(value => value + 1)}>Retry loading workspace</button></div>}
        {loadState === "ready" && <>
          {page === "overview" && <OverviewPage ingredients={currentIngredients} recipes={currentRecipes} crossContacts={currentCrossContacts} pendingIngredients={pendingIngredients.length} pendingRecipes={pendingRecipes.length} pendingCrossContacts={pendingCrossContacts.length} />}
          {page === "ingredients" && <IngredientsPage ingredients={currentIngredients} allIngredients={ingredients} expandedIngredientDetailsId={expandedIngredientDetailsId} onToggleDetails={id => setExpandedIngredientDetailsId(current => current === id ? null : id)} onAdd={() => { setRevisionTarget(null); setShowIngredientForm(true); }} onRevise={setRevisionTarget} />}
          {page === "ingredients" && showIngredientForm && <IngredientCreateForm actorId={preferences.operatorLabel} repository={repositories.ingredients} onCancel={() => setShowIngredientForm(false)} onCreated={() => { setShowIngredientForm(false); setActionNotice("Ingredient record created. It remains unverified until a human review."); setRefreshKey(value => value + 1); }} />}
          {page === "ingredients" && revisionTarget && <IngredientRevisionForm actorId={preferences.operatorLabel} ingredient={revisionTarget} recipeRevisions={recipes} ingredients={repositories.ingredients} recipes={repositories.recipes} onCancel={() => setRevisionTarget(null)} onSaved={() => { setRevisionTarget(null); setActionNotice("Ingredient revision saved. Dependent recipes were propagated as uncalculated drafts. Recalculate and submit them for a new human review."); setRefreshKey(value => value + 1); }} />}
          {page === "recipes" && <RecipesPage
            recipes={currentRecipes}
            allRecipes={recipes}
            ingredients={ingredients}
            onAdd={() => { setRecipeRevisionTarget(null); setShowRecipeForm(true); }}
            onRevise={recipe => { setShowRecipeForm(false); setRecipeRevisionTarget(recipe); }}
            onCalculate={handleCalculateRecipe}
            onSubmit={handleSubmitRecipe}
            submittingRecipeId={submittingRecipeId}
            calculatingRecipeId={calculatingRecipeId}
            expandedRecipeId={expandedRecipeId}
            expandedRecipeDetailsId={expandedRecipeDetailsId}
            onToggleDetails={id => { setExpandedRecipeId(null); setExpandedRecipeDetailsId(current => current === id ? null : id); }}
            onToggleResults={id => { setExpandedRecipeDetailsId(null); setExpandedRecipeId(current => current === id ? null : id); }}
            actionError={recipeActionError}
            calculationNotice={calculationNotice}
            onDismissNotice={() => setCalculationNotice(null)}
          />}
          {page === "recipes" && showRecipeForm && <RecipeCreateForm actorId={preferences.operatorLabel} ingredients={currentIngredients} recipes={currentRecipes} ingredientRepository={repositories.ingredients} recipeRepository={repositories.recipes} onCancel={() => setShowRecipeForm(false)} onCreated={() => { setShowRecipeForm(false); setActionNotice("Recipe draft created. Allergen calculation and approval remain separate steps."); setRefreshKey(value => value + 1); }} />}
          {page === "recipes" && recipeRevisionTarget && <RecipeRevisionForm actorId={preferences.operatorLabel} key={recipeRevisionTarget.id} source={recipeRevisionTarget} ingredients={currentIngredients} recipes={currentRecipes} ingredientRepository={repositories.ingredients} recipeRepository={repositories.recipes} onCancel={() => setRecipeRevisionTarget(null)} onSaved={revision => { setRecipeRevisionTarget(null); setActionNotice(`Recipe revision ${revision.name} · v${revision.version} saved as DRAFT. Recalculation and human approval are still required.`); setRefreshKey(value => value + 1); }} />}
          {page === "reviews" && <ReviewQueue actorId={preferences.operatorLabel} ingredients={pendingIngredients} recipes={pendingRecipes} allIngredients={ingredients} ingredientRepository={repositories.ingredients} recipeRepository={repositories.recipes} onChanged={() => setRefreshKey(value => value + 1)} />}
          {page === "cross-contact" && <CrossContactPage actorId={preferences.operatorLabel} records={crossContactRows} recipes={currentRecipes} repository={repositories.crossContacts} recipeRepository={repositories.recipes} onChanged={() => setRefreshKey(value => value + 1)} />}
          {page === "exports" && <ExportCenterPage ingredients={ingredients} recipes={currentRecipes} crossContacts={crossContactRows} />}
          {page === "data" && <DataManagementPage database={database} onRestored={() => setRefreshKey(value => value + 1)} />}
          {page === "settings" && <SettingsPage preferences={preferences} onChange={next => { setPreferences(next); return saveWorkspacePreferences(next); }} />}
        </>}
        <footer className="page-footer"><span>AllergenOps is an operational record-keeping tool.</span><span>It does not certify food safety or assess individual medical risk.</span></footer>
      </div>
    </main>
  </div>;
}
function OverviewPage({ ingredients, recipes, crossContacts, pendingIngredients, pendingRecipes, pendingCrossContacts }: { ingredients: IngredientRevision[]; recipes: RecipeRevision[]; crossContacts: CrossContactRevision[]; pendingIngredients: number; pendingRecipes: number; pendingCrossContacts: number }) {
  const approvedRecipes = recipes.filter(item => item.status === "APPROVED").length;
  const verifiedIngredients = ingredients.filter(item => item.status === "VERIFIED").length;
  const activeCrossContacts = crossContacts.filter(item => item.status === "ACTIVE").length;
  const pendingTotal = pendingIngredients + pendingRecipes + pendingCrossContacts;
  const records = [
    ...ingredients.map(item => ({ id: item.id, name: item.name, type: "Ingredient", page: "ingredients" as const, version: item.version, status: item.status, date: item.createdAt })),
    ...recipes.map(item => ({ id: item.id, name: item.name, type: "Recipe", page: "recipes" as const, version: item.version, status: item.status, date: item.createdAt })),
    ...crossContacts.map(item => ({ id: item.id, name: item.title, type: "Cross-contact", page: "cross-contact" as const, version: item.version, status: item.status, date: item.createdAt }))
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const totalRecords = ingredients.length + recipes.length + crossContacts.length;
  const attentionRows = [
    { code: "A", title: "Ingredient assertions", detail: "Unverified ingredient evidence and allergen declarations.", count: pendingIngredients, href: "#/ingredients", action: "Inspect register" },
    { code: "B", title: "Recipe sign-off", detail: "Calculated recipe revisions awaiting human review.", count: pendingRecipes, href: "#/reviews", action: "Open review queue" },
    { code: "C", title: "Cross-contact records", detail: "Draft or review-required operational declarations.", count: pendingCrossContacts, href: "#/cross-contact", action: "Inspect controls" }
  ];
  return <div className="overview folio-overview">
    <PageHeading eyebrow="FOLIO 01 / OPERATIONAL CONTROL" title="Workspace briefing" description="A live index of records requiring attention, current register coverage and recent changes." />
    <section className="folio-brief" aria-label="Operational attention summary">
      <div className="folio-brief__main">
        <div className="folio-overline"><span>ATTENTION REGISTER</span><span>01 — 03 / HUMAN CONTROL POINTS</span></div>
        <div className="folio-brief__headline">
          <strong className="folio-brief__count">{String(pendingTotal).padStart(2, "0")}</strong>
          <div><h2>{pendingTotal === 0 ? "No outstanding review items" : "Records require a human decision"}</h2><p>{pendingTotal === 0 ? "The current review queue has no ingredient, recipe or cross-contact items flagged for attention." : "Computed and recorded states remain provisional until their required human review is complete."}</p></div>
        </div>
        <div className="folio-brief__footer"><span>OPEN ITEMS / CURRENT RECORDS</span><strong>{pendingTotal} <i>/</i> {totalRecords}</strong><a href="#/reviews">Open review queue <span aria-hidden="true">↗</span></a></div>
      </div>
      <aside className="folio-brief__side">
        <span className="folio-overline">CUSTODY SNAPSHOT</span>
        <div className="folio-snapshot-row"><span>Ingredient records</span><strong>{ingredients.length.toString().padStart(2, "0")}</strong></div>
        <div className="folio-snapshot-row"><span>Verified ingredients</span><strong>{verifiedIngredients.toString().padStart(2, "0")}</strong></div>
        <div className="folio-snapshot-row"><span>Approved recipes</span><strong>{approvedRecipes.toString().padStart(2, "0")}</strong></div>
        <div className="folio-snapshot-row"><span>Active cross-contact</span><strong>{activeCrossContacts.toString().padStart(2, "0")}</strong></div>
        <div className="folio-snapshot-note"><span className="folio-ledger-mark" aria-hidden="true">✳</span><span>Counts reflect the latest loaded revision for each record.</span></div>
      </aside>
    </section>
    <section className="folio-section" aria-labelledby="folio-attention-title">
      <div className="folio-section__head"><div><span className="folio-overline">CONTROL POINTS / 01—03</span><h2 id="folio-attention-title">Attention ledger</h2></div><span className="folio-section__meta">PRIORITISE · INSPECT · ATTEST</span></div>
      <div className="folio-attention-list">
        {attentionRows.map(row => <a className="folio-attention-row" href={row.href} key={row.code}>
          <span className="folio-attention-row__code">{row.code}</span><span className="folio-attention-row__body"><strong>{row.title}</strong><small>{row.detail}</small></span>
          <span className={"folio-attention-row__count" + (row.count > 0 ? " is-pending" : "")}>{String(row.count).padStart(2, "0")}</span>
          <span className="folio-attention-row__action">{row.count > 0 ? row.action : "No action required"} <i aria-hidden="true">↗</i></span>
        </a>)}
      </div>
    </section>
    <section className="folio-section" aria-labelledby="folio-register-title">
      <div className="folio-section__head"><div><span className="folio-overline">REGISTER INDEX / CURRENT REVISIONS</span><h2 id="folio-register-title">Record inventory</h2></div><span className="folio-section__meta">{String(totalRecords).padStart(2, "0")} RECORDS INDEXED</span></div>
      <div className="folio-register-grid">
        <a href="#/ingredients" className="folio-register"><span className="folio-register__index">REG. 01 / INGREDIENTS</span><strong>{String(ingredients.length).padStart(2, "0")}</strong><span>Supplier-linked ingredient records</span><div><b>{verifiedIngredients}</b> verified <i>·</i> <b>{pendingIngredients}</b> pending</div></a>
        <a href="#/recipes" className="folio-register"><span className="folio-register__index">REG. 02 / RECIPES</span><strong>{String(recipes.length).padStart(2, "0")}</strong><span>Revision-controlled formulations</span><div><b>{approvedRecipes}</b> approved <i>·</i> <b>{pendingRecipes}</b> pending</div></a>
        <a href="#/cross-contact" className="folio-register"><span className="folio-register__index">REG. 03 / CROSS-CONTACT</span><strong>{String(crossContacts.length).padStart(2, "0")}</strong><span>Operational risk declarations</span><div><b>{activeCrossContacts}</b> active <i>·</i> <b>{pendingCrossContacts}</b> pending</div></a>
      </div>
    </section>
    <section className="folio-section folio-section--history" aria-labelledby="folio-history-title">
      <div className="folio-section__head"><div><span className="folio-overline">RECENTLY ENTERED / MAX. 06</span><h2 id="folio-history-title">Latest record activity</h2></div><span className="folio-section__meta">CREATION ORDER · DESCENDING</span></div>
      <div className="folio-history">
        {records.length === 0 ? <div className="folio-history__empty"><span>—</span><strong>Nothing has been entered yet.</strong><p>New ingredient, recipe and cross-contact records will be indexed here.</p></div> : <div className="folio-history__table-wrap"><table className="folio-history__table">
          <thead><tr><th scope="col">Record / subject</th><th scope="col">Register</th><th scope="col">Revision</th><th scope="col">Workflow state</th><th scope="col">Created</th></tr></thead>
          <tbody>{records.map(item => <tr key={item.id}><td><a href={"#/" + item.page}>{item.name}</a></td><td>{item.type}</td><td><code>REV-{String(item.version).padStart(2, "0")}</code></td><td><StatusPill status={item.status} /></td><td><time dateTime={item.date}>{new Date(item.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</time></td></tr>)}</tbody>
        </table></div>}
      </div>
    </section>
  </div>;
}

function IngredientsPage({ ingredients, allIngredients, expandedIngredientDetailsId, onToggleDetails, onAdd, onRevise }: { ingredients: IngredientRevision[]; allIngredients: IngredientRevision[]; expandedIngredientDetailsId: string | null; onToggleDetails: (id: string) => void; onAdd: () => void; onRevise: (ingredient: IngredientRevision) => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [supplier, setSupplier] = useState("ALL");
  const [sort, setSort] = useState<RegistrySort>("name-asc");
  const suppliers = useMemo(
    () => [...new Set(ingredients.map(item => item.supplierName?.trim() || "UNSPECIFIED"))]
      .sort((a, b) => a.localeCompare(b, "en-GB", { sensitivity: "base" })),
    [ingredients]
  );
  const filteredIngredients = useMemo(() => filterRegistryRecords(ingredients, {
    query,
    status,
    facets: { supplier },
    sort,
    getStatus: item => item.status,
    getFacets: item => ({ supplier: item.supplierName?.trim() || "UNSPECIFIED" }),
    getSearchText: item => [
      item.name, item.brand ?? "", item.supplierName ?? "", item.supplierReference ?? "",
      item.composition,
      ...item.assertions.map(assertion => [assertion.state, assertion.sourceId ?? "", assertion.evidenceScope ?? ""].join(" "))
    ].join(" "),
    getName: item => item.name,
    getDate: item => item.createdAt
  }), [ingredients, query, status, supplier, sort]);
  const reset = () => { setQuery(""); setStatus("ALL"); setSupplier("ALL"); setSort("name-asc"); };
  const active = Boolean(query.trim()) || status !== "ALL" || supplier !== "ALL" || sort !== "name-asc";
  const verified = ingredients.filter(item => item.status === "VERIFIED").length;
  const reviewRequired = ingredients.filter(item => item.status === "UNVERIFIED" || item.status === "REVIEW_REQUIRED").length;
  const rejected = ingredients.filter(item => item.status === "REJECTED").length;
  const assertionCounts = ingredients.reduce((counts, item) => {
    for (const assertion of item.assertions) counts[assertion.state] = (counts[assertion.state] ?? 0) + 1;
    return counts;
  }, {} as Record<string, number>);
  const unknownAssertions = assertionCounts.UNKNOWN ?? 0;
  const stateCount = (item: IngredientRevision, state: string) => item.assertions.filter(assertion => assertion.state === state).length;

  return <div className="ingredient-register">
    <PageHeading eyebrow="WORKSPACE / INGREDIENTS" title="Ingredient register" description="A controlled register of current ingredient revisions, supplier references and allergen evidence. Verification remains a separate human decision." />

    <section className="ingredient-register__summary" aria-label="Ingredient register summary">
      <div className="ingredient-register__summary-main">
        <span className="ingredient-register__label">CURRENT INGREDIENT RECORDS</span>
        <strong>{ingredients.length.toString().padStart(2, "0")}</strong>
        <span>Latest revision per ingredient</span>
      </div>
      <div className="ingredient-register__summary-stat"><span>VERIFIED</span><strong>{verified}</strong><small>Current revisions</small></div>
      <div className="ingredient-register__summary-stat ingredient-register__summary-stat--attention"><span>NEEDS REVIEW</span><strong>{reviewRequired}</strong><small>Unverified or review required</small></div>
      <div className="ingredient-register__summary-stat"><span>REJECTED</span><strong>{rejected}</strong><small>Current revisions</small></div>
      <div className="ingredient-register__summary-stat ingredient-register__summary-stat--unknown"><span>UNKNOWN ASSERTIONS</span><strong>{unknownAssertions}</strong><small>Across current records</small></div>
    </section>

    <div className="ingredient-register__toolbar">
      <div><span className="ingredient-register__label">REGISTER CONTENTS</span><p>Search by ingredient, supplier, composition or evidence reference.</p></div>
      <button type="button" className="button button--primary" onClick={onAdd}>＋ Add ingredient</button>
    </div>

    <RegistryToolbar
      id="ingredients"
      query={query}
      onQueryChange={setQuery}
      status={status}
      statusOptions={[
        { value: "ALL", label: "All statuses" },
        { value: "UNVERIFIED", label: "Unverified" },
        { value: "VERIFIED", label: "Verified" },
        { value: "REVIEW_REQUIRED", label: "Review required" },
        { value: "REJECTED", label: "Rejected" },
        { value: "ARCHIVED", label: "Archived" }
      ]}
      onStatusChange={setStatus}
      sort={sort}
      onSortChange={setSort}
      facets={[{
        key: "supplier",
        label: "Supplier",
        value: supplier,
        options: [
          { value: "ALL", label: "All suppliers" },
          ...suppliers.map(value => ({ value, label: value === "UNSPECIFIED" ? "Unspecified supplier" : value }))
        ],
        onChange: setSupplier
      }]}
      total={ingredients.length}
      shown={filteredIngredients.length}
      onReset={reset}
      active={active}
    />

    <div className="ingredient-register__legend" aria-label="Allergen assertion legend">
      <span className="ingredient-register__label">ALLERGEN ASSERTIONS</span>
      <span><i className="allergen-state allergen-state--contains">Contains</i></span>
      <span><i className="allergen-state allergen-state--may-contain">May contain</i></span>
      <span><i className="allergen-state allergen-state--unknown">Unknown</i></span>
      <span><i className="allergen-state allergen-state--absent-verified">Verified absence</i></span>
      <span className="ingredient-register__legend-note">Evidence state ≠ workflow status</span>
    </div>

    {ingredients.length === 0
      ? <EmptyState title="No ingredients recorded" detail="Create the first ingredient record to begin building the supplier and allergen evidence register." />
      : filteredIngredients.length === 0
        ? <div className="compact-empty" role="status">No ingredients match the current search and filters. Clear filters to see the full register.</div>
        : <div className="ingredient-register__table-wrap"><table className="ingredient-register__table">
          <thead><tr><th scope="col">Ingredient / supplier</th><th scope="col">Allergen profile</th><th scope="col">Revision</th><th scope="col">Workflow</th><th scope="col">Record actions</th></tr></thead>
          <tbody>{filteredIngredients.map(item => <Fragment key={item.id}>
            <tr className="ingredient-register__row">
              <td><div className="ingredient-register__name">{item.name}</div>{item.brand && <div className="ingredient-register__brand">{item.brand}</div>}<div className="ingredient-register__supplier">{item.supplierName || "Supplier not specified"}{item.supplierReference ? <span> · Ref {item.supplierReference}</span> : null}</div></td>
              <td><div className="ingredient-profile" aria-label={stateCount(item, "CONTAINS") + " contains, " + stateCount(item, "MAY_CONTAIN") + " may contain, " + stateCount(item, "UNKNOWN") + " unknown, " + stateCount(item, "ABSENT_VERIFIED") + " verified absence"}>
                <span className="ingredient-profile__count ingredient-profile__count--contains"><b>{stateCount(item, "CONTAINS")}</b><small>CONTAINS</small></span>
                <span className="ingredient-profile__count ingredient-profile__count--may"><b>{stateCount(item, "MAY_CONTAIN")}</b><small>MAY</small></span>
                <span className="ingredient-profile__count ingredient-profile__count--unknown"><b>{stateCount(item, "UNKNOWN")}</b><small>UNKNOWN</small></span>
                <span className="ingredient-profile__count ingredient-profile__count--absent"><b>{stateCount(item, "ABSENT_VERIFIED")}</b><small>ABSENT*</small></span>
              </div><span className="ingredient-register__profile-total">{item.assertions.length} / 14 assertions recorded</span></td>
              <td><strong className="ingredient-register__version">v{item.version}</strong><span className="ingredient-register__date">{new Date(item.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span></td>
              <td><StatusPill status={item.status} /></td>
              <td><div className="ingredient-register__actions"><button type="button" className="button button--quiet" onClick={() => onToggleDetails(item.id)} aria-expanded={expandedIngredientDetailsId === item.id}>{expandedIngredientDetailsId === item.id ? "Close record" : "Inspect record"}</button><button type="button" className="button button--quiet" onClick={() => onRevise(item)} disabled={item.status === "ARCHIVED"}>New revision</button></div></td>
            </tr>
            {expandedIngredientDetailsId === item.id && <tr className="record-details-row"><td colSpan={5}><IngredientRecordDetails ingredient={item} revisions={allIngredients} /></td></tr>}
          </Fragment>)}</tbody>
        </table></div>}
    <p className="ingredient-register__footnote">* “Verified absence” is an evidence assertion, not a guarantee that the ingredient is free from cross-contact. UNKNOWN is not absence. Workflow status records the review lifecycle and is displayed separately.</p>
  </div>;
}

function RecipesPage({ recipes, allRecipes, ingredients, onAdd, onRevise, onCalculate, onSubmit, submittingRecipeId, calculatingRecipeId, expandedRecipeId, expandedRecipeDetailsId, onToggleDetails, onToggleResults, actionError, calculationNotice, onDismissNotice }: {
  recipes: RecipeRevision[]; allRecipes: RecipeRevision[]; ingredients: IngredientRevision[];
  onAdd: () => void; onRevise: (recipe: RecipeRevision) => void; onCalculate: (recipe: RecipeRevision) => void; onSubmit: (recipe: RecipeRevision) => void;
  submittingRecipeId: string | null; calculatingRecipeId: string | null; expandedRecipeId: string | null; expandedRecipeDetailsId: string | null;
  onToggleDetails: (id: string) => void; onToggleResults: (id: string) => void; actionError: string | null;
  calculationNotice: { name: string; version: number; unresolvedIds: readonly string[] } | null; onDismissNotice: () => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [composition, setComposition] = useState("ALL");
  const [sort, setSort] = useState<RegistrySort>("name-asc");
  const ingredientNames = useMemo(() => new Map<string, string>(ingredients.map(item => [item.id, item.name] as const)), [ingredients]);
  const recipeNames = useMemo(() => new Map<string, string>(allRecipes.map(item => [item.id, item.name] as const)), [allRecipes]);
  const filteredRecipes = useMemo(() => filterRegistryRecords(recipes, {
    query, status, facets: { composition }, sort, getStatus: item => item.status,
    getFacets: item => {
      const hasIngredients = item.lines.some(line => line.kind === "INGREDIENT");
      const hasSubRecipes = item.lines.some(line => line.kind === "SUB_RECIPE");
      return { composition: hasIngredients && hasSubRecipes ? "MIXED" : hasIngredients ? "INGREDIENTS" : hasSubRecipes ? "SUB_RECIPES" : "EMPTY" };
    },
    getSearchText: item => [item.name, ...item.lines.map(line => line.kind === "INGREDIENT" ? ingredientNames.get(line.ingredientRevisionId) ?? line.ingredientRevisionId : recipeNames.get(line.recipeRevisionId) ?? line.recipeRevisionId), ...item.calculatedAssertions.map(assertion => assertion.state)].join(" "),
    getName: item => item.name, getDate: item => item.createdAt
  }), [recipes, allRecipes, ingredients, query, status, composition, sort, ingredientNames, recipeNames]);
  const reset = () => { setQuery(""); setStatus("ALL"); setComposition("ALL"); setSort("name-asc"); };
  const active = Boolean(query.trim()) || status !== "ALL" || composition !== "ALL" || sort !== "name-asc";
  const approved = recipes.filter(item => item.status === "APPROVED").length;
  const inReview = recipes.filter(item => item.status === "REVIEW_REQUIRED").length;
  const drafts = recipes.filter(item => item.status === "DRAFT").length;
  const calculated = recipes.filter(isCurrentCalculationSnapshot).length;
  const componentCount = recipes.reduce((total, item) => total + item.lines.length, 0);
  const compositionLabel = (item: RecipeRevision) => {
    const ingredientCount = item.lines.filter(line => line.kind === "INGREDIENT").length;
    const subRecipeCount = item.lines.length - ingredientCount;
    if (!item.lines.length) return "No components";
    if (ingredientCount && subRecipeCount) return ingredientCount + " ingredients · " + subRecipeCount + " sub-recipes";
    return ingredientCount ? ingredientCount + (ingredientCount === 1 ? " ingredient" : " ingredients") : subRecipeCount + (subRecipeCount === 1 ? " sub-recipe" : " sub-recipes");
  };
  const statusClass = (value: string) => value === "APPROVED" ? "recipe-register__workflow recipe-register__workflow--approved" : value === "REVIEW_REQUIRED" ? "recipe-register__workflow recipe-register__workflow--review" : value === "REJECTED" ? "recipe-register__workflow recipe-register__workflow--rejected" : value === "SUPERSEDED" ? "recipe-register__workflow recipe-register__workflow--superseded" : "recipe-register__workflow recipe-register__workflow--draft";

  return <div className="recipe-register">
    <PageHeading eyebrow="WORKSPACE / RECIPES" title="Recipe register" description="Revision-controlled formulations, traceable component references and allergen calculation snapshots. Calculation and human approval remain separate control points." />
    <section className="recipe-register__summary" aria-label="Recipe register summary">
      <div className="recipe-register__summary-lead"><span className="recipe-register__kicker">CURRENT RECIPE REVISIONS</span><strong>{String(recipes.length).padStart(2, "0")}</strong><small>Latest revision per recipe</small></div>
      <div className="recipe-register__metric"><span>APPROVED</span><strong>{approved}</strong><small>Human-reviewed</small></div>
      <div className="recipe-register__metric recipe-register__metric--review"><span>IN REVIEW</span><strong>{inReview}</strong><small>Awaiting decision</small></div>
      <div className="recipe-register__metric"><span>DRAFTS</span><strong>{drafts}</strong><small>Not approved</small></div>
      <div className="recipe-register__metric recipe-register__metric--calculated"><span>CALCULATED</span><strong>{calculated}</strong><small>Current engine · 14 unique categories</small></div>
    </section>
    <section className="recipe-register__ledger" aria-label="Recipe register overview">
      <div className="recipe-register__ledger-head"><div><span className="recipe-register__kicker">FORMULATION LEDGER</span><h2>Current revisions</h2></div><div className="recipe-register__ledger-meta"><strong>{componentCount}</strong><span>component references<br />across current recipes</span></div></div>
      <div className="recipe-register__toolbar"><div><span className="recipe-register__kicker">REGISTER CONTENTS</span><p>Search recipes, component names, revision references or calculated states.</p></div><button type="button" className="button button--primary" onClick={onAdd}>＋ Create recipe</button></div>
      <RegistryToolbar id="recipes" query={query} onQueryChange={setQuery} status={status}
        statusOptions={[{ value: "ALL", label: "All statuses" }, { value: "DRAFT", label: "Draft" }, { value: "REVIEW_REQUIRED", label: "Review required" }, { value: "APPROVED", label: "Approved" }, { value: "REJECTED", label: "Rejected" }, { value: "SUPERSEDED", label: "Superseded" }]}
        onStatusChange={setStatus} sort={sort} onSortChange={setSort}
        facets={[{ key: "composition", label: "Composition", value: composition, options: [{ value: "ALL", label: "All compositions" }, { value: "INGREDIENTS", label: "Ingredients only" }, { value: "SUB_RECIPES", label: "Sub-recipes only" }, { value: "MIXED", label: "Mixed composition" }, { value: "EMPTY", label: "No components" }], onChange: setComposition }]}
        total={recipes.length} shown={filteredRecipes.length} onReset={reset} active={active} />
      <div className="recipe-register__legend" aria-label="Recipe state legend"><span><i className="recipe-register__legend-mark recipe-register__legend-mark--calculated" />Calculation snapshot</span><span><i className="recipe-register__legend-mark recipe-register__legend-mark--workflow" />Human workflow</span><span className="recipe-register__legend-note">A complete calculation is not an approval.</span></div>
      {calculationNotice && <div className={calculationNotice.unresolvedIds.length ? "notice notice--warning calculation-feedback" : "notice notice--success calculation-feedback"} role="status">
        <div><strong>{calculationNotice.name} · v{calculationNotice.version} calculated.</strong><span>{calculationNotice.unresolvedIds.length ? `${calculationNotice.unresolvedIds.length} unresolved dependency reference(s) were retained as UNKNOWN. Repair the recipe composition before submitting it for review.` : "No missing dependency references were detected. UNKNOWN allergen assertions or unverified ingredients may still block approval."}</span>
        {calculationNotice.unresolvedIds.length > 0 && <ul>{calculationNotice.unresolvedIds.map(id => <li key={id}><code>{id}</code></li>)}</ul>}</div>
        <button type="button" className="button button--quiet" onClick={onDismissNotice}>Dismiss</button>
      </div>}
      {actionError && <div className="notice notice--error" role="alert"><strong>Recipe action failed.</strong><span>{actionError}</span></div>}
      {recipes.length === 0 ? <EmptyState title="No recipes recorded" detail="Create a draft recipe and add its ingredient or approved sub-recipe components." />
        : filteredRecipes.length === 0 ? <div className="compact-empty" role="status">No recipes match the current search and filters. Clear filters to see the full register.</div>
        : <div className="recipe-register__table-wrap"><table className="recipe-register__table">
          <thead><tr><th scope="col">Recipe / composition</th><th scope="col">Calculation snapshot</th><th scope="col">Revision</th><th scope="col">Human workflow</th><th scope="col">Record controls</th></tr></thead>
          <tbody>{filteredRecipes.map(item => {
            const preview = item.lines.slice(0, 2).map(line => line.kind === "INGREDIENT" ? ingredientNames.get(line.ingredientRevisionId) ?? "Unresolved ingredient" : recipeNames.get(line.recipeRevisionId) ?? "Unresolved sub-recipe");
            const isCalculated = isCurrentCalculationSnapshot(item);
            const recordedCategories = new Set(item.calculatedAssertions.map(assertion => assertion.allergenId)).size;
            const hasSnapshot = item.calculatedAssertions.length > 0;
            return <Fragment key={item.id}>
              <tr className="recipe-register__row">
                <td><div className="recipe-register__name">{item.name}</div><div className="recipe-register__composition">{compositionLabel(item)}</div><div className="recipe-register__components">{preview.length ? preview.join(" · ") + (item.lines.length > 2 ? " · +" + (item.lines.length - 2) + " more" : "") : "Composition not yet defined"}</div></td>
                <td><div className={isCalculated ? "recipe-register__calculation recipe-register__calculation--complete" : "recipe-register__calculation recipe-register__calculation--incomplete"}><strong>{recordedCategories} / 14 distinct categories</strong><span>{isCalculated ? "Current snapshot" : hasSnapshot ? "Refresh required" : "Calculation required"}</span></div></td>
                <td><strong className="recipe-register__version">v{item.version}</strong><span className="recipe-register__date">{new Date(item.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span></td>
                <td><span className={statusClass(item.status)}>{item.status.replaceAll("_", " ")}</span></td>
                <td><div className="recipe-register__actions">
                  <button type="button" className="button button--quiet" onClick={() => onToggleDetails(item.id)} aria-expanded={expandedRecipeDetailsId === item.id}>{expandedRecipeDetailsId === item.id ? "Close history" : "Inspect"}</button>
                  <button type="button" className="button button--quiet" onClick={() => onToggleResults(item.id)} aria-expanded={expandedRecipeId === item.id}>{expandedRecipeId === item.id ? "Hide profile" : "Profile"}</button>
                  {item.status !== "REVIEW_REQUIRED" && item.status !== "SUPERSEDED" && <button type="button" className="button button--quiet" onClick={() => onRevise(item)}>New revision</button>}
                  {item.status === "DRAFT" && <><button type="button" className="button button--quiet recipe-register__action-calculate" onClick={() => onCalculate(item)} disabled={calculatingRecipeId !== null || submittingRecipeId !== null}>{calculatingRecipeId === item.id ? "Calculating…" : item.calculatedAssertions.length ? "Recalculate" : "Calculate"}</button>{isCalculated && <button type="button" className="button button--primary" onClick={() => onSubmit(item)} disabled={submittingRecipeId !== null || calculatingRecipeId !== null}>{submittingRecipeId === item.id ? "Submitting…" : "Submit for review"}</button>}</>}
                </div></td>
              </tr>
              {expandedRecipeDetailsId === item.id && <tr className="record-details-row"><td colSpan={5}><RecipeRecordDetails recipe={item} revisions={allRecipes} ingredients={ingredients} /></td></tr>}
              {expandedRecipeId === item.id && <tr className="recipe-results-row"><td colSpan={5}><RecipeAllergenResults recipe={item} ingredients={ingredients} /></td></tr>}
            </Fragment>;
          })}</tbody></table></div>}
      <p className="recipe-register__footnote">A 14/14 calculation snapshot records the current computed assertions only. It does not establish that evidence is complete, that dependencies are verified, or that a person has approved the recipe. Component references remain tied to their exact stored revisions.</p>
    </section>
  </div>;
}
export default App;
