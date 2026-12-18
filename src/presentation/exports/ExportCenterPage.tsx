import { useState } from "react";
import { ALLERGENS } from "../../domain/allergens/catalog";
import type { CrossContactRevision } from "../../domain/cross-contact/cross-contact";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import { RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import {
  buildCrossContactRows,
  buildIngredientMatrixRows,
  buildRecipeMatrixRows,
  toCsv
} from "./export-utils";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function downloadCsv(filename: string, rows: ReturnType<typeof buildRecipeMatrixRows>): void {
  const blob = new Blob(["\uFEFF", toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function printRecipeMatrix(
  recipe: RecipeRevision,
  ingredients: readonly IngredientRevision[],
  crossContacts: readonly CrossContactRevision[]
) {
  const ingredientById = new Map(ingredients.map(item => [item.id, item]));
  const assertionById = new Map(recipe.calculatedAssertions.map(item => [item.allergenId, item]));
  const relevantCrossContacts = crossContacts.filter(
    item => item.status === "ACTIVE" && (item.scope === "WORKSPACE" || item.recipeId === recipe.recipeId)
  );
  const snapshotComplete =
    recipe.calculationVersion === RECIPE_CALCULATION_VERSION &&
    recipe.calculatedAssertions.length === ALLERGENS.length &&
    ALLERGENS.every(allergen => assertionById.has(allergen.id));

  const allergenRows = ALLERGENS.map(allergen => {
    const assertion = assertionById.get(allergen.id);
    const sourceIds = assertion?.sourceRevisionIds ?? [];
    const sourceNames = sourceIds.map(id => {
      const source = ingredientById.get(id);
      return source ? `${source.name} v${source.version} [${source.status}] (${source.id})` : `Unresolved revision ${id}`;
    });
    return `<tr><th>${escapeHtml(allergen.label)}</th><td><strong>${escapeHtml(assertion?.state ?? "UNKNOWN")}</strong></td><td>${escapeHtml(sourceNames.join("; ") || "No source revision recorded")}</td></tr>`;
  }).join("");

  const crossContactRows = relevantCrossContacts.length === 0
    ? `<tr><td colspan="4">No active cross-contact records linked to this workspace or recipe. Absence of a record is not evidence that cross-contact cannot occur.</td></tr>`
    : relevantCrossContacts
        .map(item => {
          const affected =
            item.allergenScope === "UNKNOWN"
              ? "Not identified"
              : item.allergenScope === "ALL_ALLERGENS"
                ? "All 14 regulated allergens"
                : item.allergenIds.map(id => ALLERGENS.find(entry => entry.id === id)?.label ?? id).join(", ");
          return `<tr><td>${escapeHtml(item.title)} (v${item.version}, ${escapeHtml(item.id)})</td><td>${escapeHtml(item.stage)} · ${escapeHtml(item.source)}</td><td>${escapeHtml(affected)}</td><td>${escapeHtml(item.controlMeasures || "Not recorded")}</td></tr>`;
        })
        .join("");

  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>${escapeHtml(recipe.name)} — Allergen Matrix</title><style>
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#181E1A;margin:28px;line-height:1.45;}
    h1{font-family:Georgia,serif;margin:0 0 6px;font-size:24px;}
    h2{font-family:Georgia,serif;margin:22px 0 8px;font-size:16px;border-bottom:2px solid #181E1A;padding-bottom:4px;}
    .meta{font-family:monospace;font-size:12px;color:#414B44;margin-bottom:14px;}
    .banner{border:1px solid #C98A22;border-left:4px solid #C98A22;background:#FDF4E1;padding:10px 12px;font-size:13px;margin:12px 0;}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px;}
    th,td{border:1px solid #C6BEB0;padding:7px 9px;text-align:left;vertical-align:top;}
    th{background:#EFECE3;}
  </style></head><body>
    <h1>${escapeHtml(recipe.name)} — Operational Allergen Matrix</h1>
    <div class="meta">Recipe v${recipe.version} · Status: ${escapeHtml(recipe.status)} · Engine v${recipe.calculationVersion} · Snapshot: ${snapshotComplete ? "COMPLETE" : "INCOMPLETE"} · Generated: ${new Date().toISOString()}</div>
    <div class="banner"><strong>Operational notice:</strong> Ingredient composition and cross-contact records are displayed separately. This matrix is not a certification, diagnostic tool, or guarantee of allergen absence.</div>
    <h2>1. Ingredient Composition (14 England Regulated Allergens)</h2>
    <table><thead><tr><th>Allergen</th><th>Calculated State</th><th>Source Ingredient Revisions</th></tr></thead><tbody>${allergenRows}</tbody></table>
    <h2>2. Active Cross-Contact Records (Separate Boundary)</h2>
    <table><thead><tr><th>Record</th><th>Process Context</th><th>Affected Allergens</th><th>Declared Controls</th></tr></thead><tbody>${crossContactRows}</tbody></table>
  </body></html>`;

  const win = window.open("", "_blank");
  if (!win) {
    throw new Error("Pop-up blocked. Allow pop-ups for this site to open the printable matrix.");
  }
  // Detach the new document from its opener before writing any user-derived content.
  win.opener = null;
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export function ExportCenterPage({
  ingredients,
  recipes,
  crossContacts
}: {
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  crossContacts: CrossContactRevision[];
}) {
  const exportableRecipes = recipes.filter(item => item.status !== "SUPERSEDED");
  const [selectedRecipeId, setSelectedRecipeId] = useState(exportableRecipes[0]?.id ?? "");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedRecipe = exportableRecipes.find(item => item.id === selectedRecipeId) ?? exportableRecipes[0] ?? null;

  function runExport(action: () => void, successText: string) {
    setError(null);
    setNotice(null);
    try {
      action();
      setNotice(successText);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Export failed.");
    }
  }

  return (
    <>
      <header className="dossier-header">
        <div>
          <div className="dossier-header__eyebrow">COMPLIANCE EXPORT & PRINT DESK</div>
          <h1 className="dossier-header__title">Exports & print</h1>
          <p className="dossier-header__desc">
            Generate traceable UTF-8 CSV registers with spreadsheet-formula neutralization or open print-ready kitchen allergen matrices preserving exact revision provenance.
          </p>
        </div>
      </header>

      {error && <div className="notice notice--error" role="alert">{error}</div>}
      {notice && <div className="notice notice--success" role="status">{notice}</div>}

      <div className="notice notice--warning">
        <strong>Export provenance</strong>
        <span>Exports reflect the current local IndexedDB state. Missing or uncalculated recipe snapshots are explicitly flagged; missing categories remain UNKNOWN.</span>
      </div>

      <section className="export-desk" aria-label="Export options">
        <article className="export-card">
          <div>
            <div className="dossier-header__eyebrow">01 / PRINT-TO-PDF MATRIX</div>
            <h2>Printable recipe allergen matrix</h2>
            <p style={{ marginTop: "6px", fontSize: "14px", color: "var(--ink-secondary)" }}>
              Generates a structured print dossier separating ingredient composition from active cross-contact records, with source verification status.
            </p>
          </div>
          {exportableRecipes.length === 0 ? (
            <div className="export-card__meta">No recipes available to print yet.</div>
          ) : (
            <label className="field">
              <span>Select recipe revision</span>
              <select value={selectedRecipe?.id ?? ""} onChange={event => setSelectedRecipeId(event.target.value)}>
                {exportableRecipes.map(item => (
                  <option key={item.id} value={item.id}>{item.name} · v{item.version} · {item.status.replaceAll("_", " ")}</option>
                ))}
              </select>
            </label>
          )}
          <div className="export-card__actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!selectedRecipe}
              onClick={() => selectedRecipe && runExport(() => printRecipeMatrix(selectedRecipe, ingredients, crossContacts), `Print view opened for ${selectedRecipe.name}.`)}
            >
              Open printable matrix
            </button>
          </div>
        </article>

        <article className="export-card">
          <div>
            <div className="dossier-header__eyebrow">02 / CSV MATRIX</div>
            <h2>Recipe allergen matrix CSV</h2>
            <p style={{ marginTop: "6px", fontSize: "14px", color: "var(--ink-secondary)" }}>
              One row per recipe revision and allergen category. Missing or incomplete calculation snapshots are flagged.
            </p>
          </div>
          <div className="export-card__meta">
            {exportableRecipes.length} current recipe revisions · {exportableRecipes.length * ALLERGENS.length} matrix rows
          </div>
          <div className="export-card__actions">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={exportableRecipes.length === 0}
              onClick={() => runExport(() => downloadCsv("allergenops-recipe-allergen-matrix.csv", buildRecipeMatrixRows(exportableRecipes, ingredients)), "Recipe allergen matrix CSV downloaded.")}
            >
              Download recipe matrix CSV
            </button>
          </div>
        </article>

        <article className="export-card">
          <div>
            <div className="dossier-header__eyebrow">03 / CSV REGISTER</div>
            <h2>Ingredient allergen register CSV</h2>
            <p style={{ marginTop: "6px", fontSize: "14px", color: "var(--ink-secondary)" }}>
              One row per ingredient revision and allergen category, including supplier references and evidence scope.
            </p>
          </div>
          <div className="export-card__meta">
            {ingredients.length} ingredient revisions · {ingredients.length * ALLERGENS.length} assertion rows
          </div>
          <div className="export-card__actions">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={ingredients.length === 0}
              onClick={() => runExport(() => downloadCsv("allergenops-ingredient-allergen-register.csv", buildIngredientMatrixRows(ingredients)), "Ingredient allergen register CSV downloaded.")}
            >
              Download ingredient CSV
            </button>
          </div>
        </article>

        <article className="export-card">
          <div>
            <div className="dossier-header__eyebrow">04 / CSV HAZARD REGISTER</div>
            <h2>Cross-contact register CSV</h2>
            <p style={{ marginTop: "6px", fontSize: "14px", color: "var(--ink-secondary)" }}>
              All cross-contact revisions with process stage, transfer source, affected allergens, and declared controls.
            </p>
          </div>
          <div className="export-card__meta">
            {crossContacts.length} cross-contact revisions recorded
          </div>
          <div className="export-card__actions">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={crossContacts.length === 0}
              onClick={() => runExport(() => downloadCsv("allergenops-cross-contact-register.csv", buildCrossContactRows(crossContacts)), "Cross-contact register CSV downloaded.")}
            >
              Download cross-contact CSV
            </button>
          </div>
        </article>
      </section>
    </>
  );
}
