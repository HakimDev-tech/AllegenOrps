import { useMemo, useState } from "react";
import { ALLERGENS } from "../../domain/allergens/catalog";
import type { IngredientRevision } from "../../domain/ingredients/ingredient";
import type { RecipeRevision } from "../../domain/recipes/recipe";
import type { CrossContactRevision } from "../../domain/cross-contact/cross-contact";
import { RECIPE_CALCULATION_VERSION } from "../../domain/recipes/aggregate-allergens";
import {
  buildCrossContactRows,
  buildIngredientMatrixRows,
  buildRecipeMatrixRows,
  latestCrossContactRecords,
  toCsv
} from "./export-utils";

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  };
  return value.replace(/[&<>"']/g, character => entities[character] ?? character);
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
): void {
  const printWindow = window.open("", "_blank");
  if (!printWindow) throw new Error("The print window was blocked. Allow pop-ups for this local application and try again.");
  printWindow.opener = null;

  const ingredientById = new Map(ingredients.map(item => [item.id, item]));
  const assertions = new Map(recipe.calculatedAssertions.map(item => [item.allergenId, item]));
  const snapshotComplete = recipe.calculationVersion === RECIPE_CALCULATION_VERSION &&
    ALLERGENS.every(allergen => assertions.has(allergen.id));
  const allergenRows = ALLERGENS.map(allergen => {
    const assertion = assertions.get(allergen.id);
    const sourceIds = assertion?.sourceRevisionIds ?? [];
    const sourceNames = sourceIds.map(id => {
      const source = ingredientById.get(id);
      return source ? `${source.name} v${source.version} [${source.status}] (${source.id})` : `Unresolved revision ${id}`;
    });
    return `<tr><th>${escapeHtml(allergen.label)}</th><td><strong>${escapeHtml(assertion?.state ?? "UNKNOWN")}</strong></td><td>${escapeHtml(sourceNames.join("; ") || "No source revision recorded")}</td></tr>`;
  }).join("");
  const related = latestCrossContactRecords(crossContacts).filter(record =>
    record.scope === "WORKSPACE" || record.recipeId === recipe.recipeId
  );
  const contactRows = related.map(record => `<tr><th>${escapeHtml(record.title)}<br><small>Record: ${escapeHtml(record.recordId)}<br>Revision: ${escapeHtml(record.id)} v${record.version}</small></th><td>${escapeHtml(record.status)}</td><td>${escapeHtml(record.allergenScope === "SPECIFIC" ? record.allergenIds.map(id => ALLERGENS.find(item => item.id === id)?.label ?? id).join(", ") : record.allergenScope === "ALL_ALLERGENS" ? "All regulated allergens" : "Not identified")}</td><td>${escapeHtml(record.scope === "WORKSPACE" ? "Workspace-wide" : `Recipe ${record.recipeId ?? "unavailable"}`)}<br>${escapeHtml(record.stage)} · ${escapeHtml(record.source)}<br><small>${escapeHtml(record.location || "Location not specified")}</small></td><td>${escapeHtml(record.scenario)}</td><td>${escapeHtml(record.controlMeasures || "Not recorded")}<br><small>Responsible: ${escapeHtml(record.responsiblePerson || "Not assigned")} · Review due: ${escapeHtml(record.reviewDueAt || "Not scheduled")} · Reviewed: ${escapeHtml(record.reviewedAt || "Not reviewed")} · By: ${escapeHtml(record.reviewerId || "Not recorded")}</small></td></tr>`).join("");
  const warnings = [
    !snapshotComplete ? "The calculation snapshot is missing, incomplete or uses an outdated engine version. Missing composition states are shown as UNKNOWN." : "",
    recipe.status !== "APPROVED" ? `Recipe workflow status is ${recipe.status}; this revision is not approved.` : "",
    "Composition results describe ingredient declarations only and do not assess cross-contact.",
    "Cross-contact entries are operator declarations. Their presence does not prove that controls are effective; an empty section does not prove that no transfer route exists.",
    "This document is an operational record, not a food-safety certificate, legal determination or guarantee of allergen absence."
  ].filter(Boolean);
  const generatedAt = new Date().toISOString();
  const documentHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Allergen matrix - ${escapeHtml(recipe.name)}</title><style>
    @page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font:10pt/1.45 Arial,sans-serif;color:#202923;margin:0}
    header{border-bottom:2px solid #244d3a;padding-bottom:12px;margin-bottom:16px}h1{font-size:22pt;margin:0 0 5px}h2{font-size:14pt;margin:22px 0 8px}p{margin:4px 0}
    .meta{color:#58645b;font-size:9pt}.warning{border:1px solid #b58b43;background:#fbf5e9;padding:10px 12px;margin:12px 0}.warning ul{margin:5px 0 0;padding-left:18px}
    table{width:100%;border-collapse:collapse;font-size:8.5pt;table-layout:fixed}th,td{border:1px solid #d9dfd9;padding:6px 7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
    thead th{background:#edf1ed;font-weight:700} .composition th{width:28%}.composition td:nth-child(2){width:22%}.composition td:nth-child(3){width:50%}
    .cross th:nth-child(1){width:15%}.cross td:nth-child(2){width:9%}.cross td:nth-child(3){width:14%}.cross td:nth-child(4){width:18%}.cross td:nth-child(5){width:23%}.cross td:nth-child(6){width:21%}
    small{color:#58645b}footer{margin-top:20px;padding-top:8px;border-top:1px solid #d9dfd9;color:#667168;font-size:8pt}
    @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}tr{break-inside:avoid}h2{break-after:avoid}}
  </style></head><body>
    <header><div class="meta">ALLERGENOPS · ENGLAND PROFILE · 14 REGULATED ALLERGEN CATEGORIES</div><h1>Recipe allergen matrix</h1>
    <p><strong>${escapeHtml(recipe.name)}</strong> · Recipe ID ${escapeHtml(recipe.recipeId)} · Revision v${recipe.version}</p>
    <p class="meta">Revision ID: ${escapeHtml(recipe.id)} · Workflow: ${escapeHtml(recipe.status)} · Calculation engine: v${recipe.calculationVersion} · Generated: ${escapeHtml(generatedAt)}</p></header>
    <section class="warning"><strong>Read before use</strong><ul>${warnings.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>
    <h2>1. Ingredient composition — calculated declarations</h2>
    <table class="composition"><thead><tr><th>Regulated allergen</th><th>Composition state</th><th>Source ingredient revisions</th></tr></thead><tbody>${allergenRows}</tbody></table>
    <h2>2. Cross-contact register — separate operational declarations</h2>
    ${related.length ? `<table class="cross"><thead><tr><th>Record</th><th>Status</th><th>Allergen scope</th><th>Process / source</th><th>Potential transfer scenario</th><th>Declared controls / accountability</th></tr></thead><tbody>${contactRows}</tbody></table>` : "<p>No matching workspace-wide or recipe-specific records are currently recorded. This is not evidence that cross-contact is absent.</p>"}
    <footer>Local workspace export · Data may have changed after generation · Keep this document under the establishment's document-control process. AllergenOps does not certify safety or validate control effectiveness.</footer>
    <script>window.addEventListener("load",()=>window.print());</script>
  </body></html>`;
  printWindow.document.open();
  printWindow.document.write(documentHtml);
  printWindow.document.close();
}

export function ExportCenterPage({ ingredients, recipes, crossContacts }: {
  ingredients: IngredientRevision[];
  recipes: RecipeRevision[];
  crossContacts: CrossContactRevision[];
}) {
  const exportableRecipes = useMemo(() => recipes.filter(item => item.status !== "SUPERSEDED"), [recipes]);
  const [selectedRecipeId, setSelectedRecipeId] = useState(exportableRecipes[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const selectedRecipe = exportableRecipes.find(item => item.id === selectedRecipeId) ?? exportableRecipes[0];

  function runExport(action: () => void, success: string) {
    setError(null);
    setMessage(null);
    try {
      action();
      setMessage(success);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The export could not be generated.");
    }
  }

  const latestContacts = latestCrossContactRecords(crossContacts);
  const approvedRecipes = exportableRecipes.filter(item => item.status === "APPROVED").length;
  const currentSnapshots = exportableRecipes.filter(item => item.calculationVersion === RECIPE_CALCULATION_VERSION && item.calculatedAssertions.length === ALLERGENS.length && ALLERGENS.every(allergen => item.calculatedAssertions.some(assertion => assertion.allergenId === allergen.id))).length;
  return <div className="export-center">
    <div className="page-heading export-center__heading"><div><div className="eyebrow">WORKSPACE / DOCUMENT CONTROL</div><h1>Export center</h1>
      <p>Generate traceable local CSV registers and print-ready recipe matrices for operational review.</p></div></div>
    <section className="export-center__summary" aria-label="Export inventory">
      <div className="export-center__summary-lead"><span>DOCUMENT INVENTORY</span><strong>{(exportableRecipes.length + ingredients.length + latestContacts.length).toString().padStart(2, "0")}</strong><small>records available for export</small></div>
      <div className="export-center__metric"><span>RECIPE REVISIONS</span><strong>{exportableRecipes.length}</strong><small>{approvedRecipes} approved</small></div>
      <div className="export-center__metric"><span>INGREDIENT REVISIONS</span><strong>{ingredients.length}</strong><small>allergen assertion records</small></div>
      <div className="export-center__metric"><span>CROSS-CONTACT</span><strong>{latestContacts.length}</strong><small>latest record revisions</small></div>
      <div className="export-center__metric export-center__metric--snapshot"><span>CURRENT SNAPSHOTS</span><strong>{currentSnapshots}/{exportableRecipes.length}</strong><small>recipe calculation versions</small></div>
    </section>
    <div className="export-center__notice notice notice--warning" role="note">
      Exports reflect the records currently loaded in this browser. They are point-in-time operational documents, not legal labels, safety certificates or proof that cross-contact is controlled.
    </div>
    {error && <div className="notice notice--error" role="alert">{error}</div>}
    {message && <div className="notice notice--success" role="status">{message}</div>}
    <section className="export-center__section export-section">
      <div className="export-section__heading export-center__section-heading"><div><div className="export-center__section-index">01 <span>/</span> RECIPE MATRIX</div><h2>Print a recipe allergen matrix</h2>
        <p>Includes all 14 categories, composition states, source ingredient revisions, workflow status and separate matching cross-contact declarations.</p></div></div>
      {exportableRecipes.length === 0 ? <p className="export-empty">No non-superseded recipe revisions are available to print.</p> : <>
        <label className="field export-recipe-select export-center__recipe-select"><span>Recipe revision</span><select value={selectedRecipe?.id ?? ""} onChange={event => setSelectedRecipeId(event.target.value)}>{exportableRecipes.map(recipe => <option key={recipe.id} value={recipe.id}>{recipe.name} · v{recipe.version} · {recipe.status}</option>)}</select></label>
        {selectedRecipe && <div className="export-selection-meta export-center__selection-meta"><span>Recipe ID: {selectedRecipe.recipeId}</span><span>Revision: v{selectedRecipe.version}</span><span>Status: {selectedRecipe.status}</span><span>Calculated categories: {selectedRecipe.calculatedAssertions.length}/14</span></div>}
        <div className="export-center__print-action"><span>OUTPUT · BROWSER PRINT DIALOG</span><button type="button" className="button button--primary" onClick={() => selectedRecipe && runExport(() => printRecipeMatrix(selectedRecipe, ingredients, crossContacts), "Print view opened. Use your browser's Print dialog and select Save as PDF.")}>Open print / Save as PDF <span aria-hidden="true">↗</span></button></div>
      </>}
    </section>
    <section className="export-section">
      <div className="export-section__heading"><div><div className="export-center__section-index">02 <span>/</span> CSV REGISTERS</div><h2>Download structured data</h2><p>UTF-8 CSV with a header row, quoted fields, spreadsheet-formula neutralization and revision identifiers.</p></div></div>
      <div className="export-center__action-grid export-action-grid">
        <article className="export-center__action export-center__action--recipe"><div className="export-center__action-top"><span>CSV / 01</span><span aria-hidden="true">↗</span></div><strong>Recipe allergen matrix</strong><p>One row per recipe revision and allergen category. Missing or incomplete calculation snapshots are flagged; missing categories remain UNKNOWN.</p><span>{exportableRecipes.length} current recipe revisions · {exportableRecipes.length * ALLERGENS.length} matrix rows</span>
          <button type="button" className="button button--quiet" disabled={exportableRecipes.length === 0} onClick={() => runExport(() => downloadCsv("allergenops-recipe-allergen-matrix.csv", buildRecipeMatrixRows(exportableRecipes, ingredients)), "Recipe allergen matrix CSV downloaded.")}>Download recipe matrix CSV</button></article>
        <article className="export-center__action export-center__action--ingredient"><div className="export-center__action-top"><span>CSV / 02</span><span aria-hidden="true">↗</span></div><strong>Ingredient allergen register</strong><p>One row per ingredient revision and allergen category, including supplier and evidence provenance.</p><span>{ingredients.length} ingredient revisions · {ingredients.length * ALLERGENS.length} assertion rows</span>
          <button type="button" className="button button--quiet" disabled={ingredients.length === 0} onClick={() => runExport(() => downloadCsv("allergenops-ingredient-allergen-register.csv", buildIngredientMatrixRows(ingredients)), "Ingredient allergen register CSV downloaded.")}>Download ingredient CSV</button></article>
        <article className="export-center__action export-center__action--contact"><div className="export-center__action-top"><span>CSV / 03</span><span aria-hidden="true">↗</span></div><strong>Cross-contact register</strong><p>Latest revision per record, with lifecycle status, scenario, declared controls, owner, review date and evidence reference.</p><span>{latestContacts.length} current cross-contact records</span>
          <button type="button" className="button button--quiet" disabled={latestContacts.length === 0} onClick={() => runExport(() => downloadCsv("allergenops-cross-contact-register.csv", buildCrossContactRows(crossContacts)), "Cross-contact register CSV downloaded.")}>Download cross-contact CSV</button></article>
      </div>
    </section>
    <section className="export-center__notes data-management-notes"><h2>Interpretation and limitations</h2><ul>
      <li>Recipe composition and cross-contact are exported as separate sections and separate CSV datasets. They must not be merged into a single allergen conclusion.</li>
      <li>Missing allergen assertions export as UNKNOWN. An absent calculation or outdated engine version is flagged as not current; it is not silently treated as a valid negative result.</li>
      <li>Recipe and ingredient revision IDs are retained so an export can be traced to the exact local snapshots. The export itself is not digitally signed.</li>
      <li>CSV files contain operational data in plaintext. Store and distribute them under the establishment's document-control and access procedures.</li>
      <li>The PDF workflow uses the browser print dialog. Choose “Save as PDF”; page layout and printer settings are controlled by the browser.</li>
    </ul></section>
  </div>;
}
