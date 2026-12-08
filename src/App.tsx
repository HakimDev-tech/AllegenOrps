import { useEffect, useMemo, useState } from "react";
import type { IngredientRevision } from "./domain/ingredients/ingredient";
import type { RecipeRevision } from "./domain/recipes/recipe";
import { IngredientRepository, RecipeRepository } from "./infrastructure/persistence";
import { IngredientCreateForm } from "./presentation/ingredients/IngredientCreateForm";
import { IngredientRevisionForm } from "./presentation/ingredients/IngredientRevisionForm";
import { RecipeCreateForm } from "./presentation/recipes/RecipeCreateForm";
import { RecipeCreateForm } from "./presentation/recipes/RecipeCreateForm";
import "./presentation/styles.css";

type Page = "overview" | "ingredients" | "recipes" | "reviews";
type LoadState = "loading" | "ready" | "error";
interface AppProps { database: IDBDatabase }

function pageFromHash(): Page {
  const path = window.location.hash.replace(/^#\/?/, "");
  return path === "ingredients" || path === "recipes" || path === "reviews" ? path : "overview";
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
function App({ database }: AppProps) {
  const repositories = useMemo(() => ({ ingredients: new IngredientRepository(database), recipes: new RecipeRepository(database) }), [database]);
  const [page, setPage] = useState<Page>(pageFromHash);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [ingredients, setIngredients] = useState<IngredientRevision[]>([]);
  const [recipes, setRecipes] = useState<RecipeRevision[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showIngredientForm, setShowIngredientForm] = useState(false);
  const [revisionTarget, setRevisionTarget] = useState<IngredientRevision | null>(null);
  const [showRecipeForm, setShowRecipeForm] = useState(false);
  const [showRecipeForm, setShowRecipeForm] = useState(false);

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    let active = true;
    setLoadState("loading");
    Promise.all([repositories.ingredients.listAll(), repositories.recipes.listAll()])
      .then(([ingredientRows, recipeRows]) => {
        if (!active) return;
        setIngredients(ingredientRows); setRecipes(recipeRows); setError(null); setLoadState("ready");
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
  const pendingIngredients = currentIngredients.filter(item => item.status === "UNVERIFIED" || item.status === "REVIEW_REQUIRED");
  const pendingRecipes = currentRecipes.filter(item => item.status === "REVIEW_REQUIRED");
  const navigation: { id: Page; label: string; number?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "ingredients", label: "Ingredients", number: currentIngredients.length },
    { id: "recipes", label: "Recipes", number: currentRecipes.length },
    { id: "reviews", label: "Review queue", number: pendingIngredients.length + pendingRecipes.length }
  ];

  return <div className="app-frame">
    <aside className="sidebar">
      <a className="brand" href="#/overview" aria-label="AllergenOps overview"><span className="brand__symbol">A</span><span className="brand__wordmark">allergen<span>ops</span><small>FOOD OPERATIONS</small></span></a>
      <div className="sidebar__section-label">WORKSPACE</div>
      <nav className="primary-nav" aria-label="Main navigation">
        {navigation.map(item => <a key={item.id} href={"#/" + item.id} className={page === item.id ? "nav-link nav-link--active" : "nav-link"} aria-current={page === item.id ? "page" : undefined}>
          <span className={"nav-icon nav-icon--" + item.id} aria-hidden="true" /><span>{item.label}</span>{item.number !== undefined && <span className="nav-count">{item.number}</span>}
        </a>)}
      </nav>
      <div className="sidebar__footer"><div className="local-indicator"><span /> Local database connected</div><p>Offline-first workspace<br />Data stays on this device</p><span className="sidebar__version">ALLERGENOPS · PREVIEW 0.1</span></div>
    </aside>
    <main className="main-panel">
      <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span className="breadcrumb__slash">/</span><strong>{navigation.find(item => item.id === page)?.label}</strong></div><div className="topbar__right"><span className="environment-tag">LOCAL WORKSPACE</span><span className="avatar" aria-label="Local operator">OP</span></div></header>
      <div className="page-content">
        {loadState === "loading" && <div className="notice notice--info" role="status">Loading local records…</div>}
        {loadState === "error" && <div className="notice notice--error" role="alert"><strong>Could not load workspace data.</strong><span>{error}</span></div>}
        {loadState === "ready" && <>
          {page === "overview" && <OverviewPage ingredients={currentIngredients} recipes={currentRecipes} pendingIngredients={pendingIngredients.length} pendingRecipes={pendingRecipes.length} />}
          {page === "ingredients" && <IngredientsPage ingredients={currentIngredients} onAdd={() => { setRevisionTarget(null); setShowIngredientForm(true); }} onRevise={setRevisionTarget} />}
          {page === "ingredients" && showIngredientForm && <IngredientCreateForm repository={repositories.ingredients} onCancel={() => setShowIngredientForm(false)} onCreated={() => { setShowIngredientForm(false); setRefreshKey(value => value + 1); }} />}
          {page === "ingredients" && revisionTarget && <IngredientRevisionForm ingredient={revisionTarget} recipeRevisions={recipes} ingredients={repositories.ingredients} recipes={repositories.recipes} onCancel={() => setRevisionTarget(null)} onSaved={() => { setRevisionTarget(null); setRefreshKey(value => value + 1); }} />}
          {page === "recipes" && <RecipesPage recipes={currentRecipes} onAdd={() => setShowRecipeForm(true)} />}
          {page === "recipes" && showRecipeForm && <RecipeCreateForm ingredients={currentIngredients} recipes={currentRecipes} ingredientRepository={repositories.ingredients} recipeRepository={repositories.recipes} onCancel={() => setShowRecipeForm(false)} onCreated={() => { setShowRecipeForm(false); setRefreshKey(value => value + 1); }} />}
          {page === "recipes" && showRecipeForm && <RecipeCreateForm ingredients={currentIngredients} recipes={currentRecipes} ingredientRepository={repositories.ingredients} recipeRepository={repositories.recipes} onCancel={() => setShowRecipeForm(false)} onCreated={() => { setShowRecipeForm(false); setRefreshKey(value => value + 1); }} />}
          {page === "reviews" && <ReviewsPage ingredients={pendingIngredients} recipes={pendingRecipes} />}
        </>}
        <footer className="page-footer"><span>AllergenOps is an operational record-keeping tool.</span><span>It does not certify food safety or assess individual medical risk.</span></footer>
      </div>
    </main>
  </div>;
}
function Metric({ label, value, detail, accent }: { label: string; value: number; detail: string; accent?: "amber" | "blue" }) {
  return <article className="metric-card"><div className="metric-card__top"><span>{label}</span><span className={accent ? "metric-dot metric-dot--" + accent : "metric-dot"} /></div><strong>{value}</strong><p>{detail}</p></article>;
}
function OverviewPage({ ingredients, recipes, pendingIngredients, pendingRecipes }: { ingredients: IngredientRevision[]; recipes: RecipeRevision[]; pendingIngredients: number; pendingRecipes: number }) {
  const approvedRecipes = recipes.filter(item => item.status === "APPROVED").length;
  const verifiedIngredients = ingredients.filter(item => item.status === "VERIFIED").length;
  const records = [
    ...ingredients.map(item => ({ id: item.id, name: item.name, type: "Ingredient", version: item.version, status: item.status, date: item.createdAt })),
    ...recipes.map(item => ({ id: item.id, name: item.name, type: "Recipe", version: item.version, status: item.status, date: item.createdAt }))
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return <>
    <PageHeading eyebrow="WORKSPACE / OVERVIEW" title="Operational overview" description="A current view of your ingredient records, recipe status and outstanding reviews." />
    <section className="metric-grid" aria-label="Workspace metrics">
      <Metric label="Ingredient records" value={ingredients.length} detail={verifiedIngredients + " verified records"} />
      <Metric label="Current recipes" value={recipes.length} detail={approvedRecipes + " approved recipes"} />
      <Metric label="Ingredient checks" value={pendingIngredients} detail="Awaiting verification" accent="amber" />
      <Metric label="Recipe reviews" value={pendingRecipes} detail="Awaiting human review" accent="blue" />
    </section>
    <section className="content-section"><div className="section-heading"><div><div className="eyebrow">ATTENTION REQUIRED</div><h2>Review workload</h2></div><a href="#/reviews" className="text-link">Open review queue <span aria-hidden="true">→</span></a></div>
      <div className="workload-panel">
        <div className="workload-item"><div className="workload-icon workload-icon--ingredient">I</div><div><strong>Ingredient verification</strong><p>Check supplier evidence and record all 14 regulated allergens.</p></div><span className="workload-value">{pendingIngredients}</span></div>
        <div className="workload-divider" />
        <div className="workload-item"><div className="workload-icon workload-icon--recipe">R</div><div><strong>Recipe approval</strong><p>Review the calculated allergen profile and dependency status.</p></div><span className="workload-value">{pendingRecipes}</span></div>
      </div>
    </section>
    <section className="content-section"><div className="section-heading"><div><div className="eyebrow">LATEST RECORDS</div><h2>Recently added</h2></div></div>
      <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Record</th><th>Type</th><th>Version</th><th>Status</th></tr></thead><tbody>
        {records.map(item => <tr key={item.id}><td className="record-name">{item.name}</td><td>{item.type}</td><td>v{item.version}</td><td><StatusPill status={item.status} /></td></tr>)}
        {records.length === 0 && <tr><td colSpan={4}><EmptyState title="No records yet" detail="Your ingredient and recipe records will appear here once created." /></td></tr>}
      </tbody></table></div>
    </section>
  </>;
}
function IngredientsPage({ ingredients, onAdd, onRevise }: { ingredients: IngredientRevision[]; onAdd: () => void; onRevise: (ingredient: IngredientRevision) => void }) {
  return <><PageHeading eyebrow="WORKSPACE / INGREDIENTS" title="Ingredients" description="Versioned ingredient records and their current verification state." />
    <div className="list-toolbar"><div className="list-summary"><strong>{ingredients.length}</strong> current ingredient records</div><button type="button" className="button button--primary" onClick={onAdd}>＋ Add ingredient</button></div>
    {ingredients.length === 0 ? <EmptyState title="No ingredients recorded" detail="Create the first ingredient record to begin building your verified ingredient register." /> :
      <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Ingredient</th><th>Supplier</th><th>Version</th><th>Allergen assertions</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {ingredients.map(item => <tr key={item.id}><td><div className="record-name">{item.name}</div>{item.brand && <div className="record-subtitle">{item.brand}</div>}</td><td>{item.supplierName || "Not specified"}</td><td>v{item.version}</td><td>{item.assertions.length} / 14</td><td><StatusPill status={item.status} /></td><td><button type="button" className="button button--quiet" onClick={() => onRevise(item)} disabled={item.status === "ARCHIVED"}>New revision</button></td></tr>)}
      </tbody></table></div>}
  </>;
}
function RecipesPage({ recipes, onAdd }: { recipes: RecipeRevision[]; onAdd: () => void }) {
  return <><PageHeading eyebrow="WORKSPACE / RECIPES" title="Recipes" description="Versioned recipes, ingredient composition and approved sub-recipe dependencies." />
    <div className="list-toolbar"><div className="list-summary"><strong>{recipes.length}</strong> current recipe records</div><button type="button" className="button button--primary" onClick={onAdd}>＋ Create recipe</button></div>
    {recipes.length === 0 ? <EmptyState title="No recipes recorded" detail="Create a draft recipe and add its ingredient or approved sub-recipe components." /> :
      <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Recipe</th><th>Components</th><th>Version</th><th>Calculated allergens</th><th>Status</th></tr></thead><tbody>
        {recipes.map(item => <tr key={item.id}><td className="record-name">{item.name}</td><td>{item.lines.length}</td><td>v{item.version}</td><td>{item.calculatedAssertions.length} / 14</td><td><StatusPill status={item.status} /></td></tr>)}
      </tbody></table></div>}
  </>;
}
function ReviewsPage({ ingredients, recipes }: { ingredients: IngredientRevision[]; recipes: RecipeRevision[] }) {
  return <><PageHeading eyebrow="WORKSPACE / REVIEW QUEUE" title="Review queue" description="Records that require an explicit human verification or approval decision." />
    <div className="notice notice--warning"><strong>Human review is mandatory.</strong><span>AllergenOps never verifies ingredients or approves recipes automatically.</span></div>
    <section className="content-section"><div className="section-heading"><div><div className="eyebrow">INGREDIENTS</div><h2>Awaiting verification</h2></div><span className="section-count">{ingredients.length}</span></div>
      {ingredients.length === 0 ? <div className="compact-empty">No ingredient verification pending.</div> : <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Ingredient</th><th>Supplier</th><th>Version</th><th>Status</th></tr></thead><tbody>{ingredients.map(item => <tr key={item.id}><td className="record-name">{item.name}</td><td>{item.supplierName || "Not specified"}</td><td>v{item.version}</td><td><StatusPill status={item.status} /></td></tr>)}</tbody></table></div>}
    </section>
    <section className="content-section"><div className="section-heading"><div><div className="eyebrow">RECIPES</div><h2>Awaiting approval</h2></div><span className="section-count">{recipes.length}</span></div>
      {recipes.length === 0 ? <div className="compact-empty">No recipe approval pending.</div> : <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Recipe</th><th>Components</th><th>Version</th><th>Status</th></tr></thead><tbody>{recipes.map(item => <tr key={item.id}><td className="record-name">{item.name}</td><td>{item.lines.length}</td><td>v{item.version}</td><td><StatusPill status={item.status} /></td></tr>)}</tbody></table></div>}
    </section>
  </>;
}
export default App;
