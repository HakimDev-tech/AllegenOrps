# AllergenOps — UI/UX Audit (UI-01)

**Status:** Audit completed from the repository source  
**Baseline:** `main` at `72bf2dda4c29ba8871353c2585da95ffb392742c`  
**Scope:** Current application shell, presentation components, visual assets, CSS architecture, responsive rules and interaction patterns.  
**Out of scope:** Changing the visual design, editing application components, changing domain logic or altering persisted data.

## 1. Executive assessment

The current interface is functional and has a consistent restrained palette, but it does not yet establish a distinctive product identity. Its visual language is largely assembled from familiar admin-dashboard conventions: dark fixed sidebar, pale neutral canvas, white bordered panels, small labels, generic status pills and compact tables. The result reads as a serviceable internal CRUD workspace rather than a designed, recognisable food-operations product.

This is not a judgement that the application is unusable. It is a judgement that the visual system is not yet differentiated enough for a polished commercial product.

**Audit conclusion: major visual redesign required.** Preserve the workflows, data semantics and safety affordances; redesign their visual expression.

## 2. Repository inventory

| Surface | Current implementation | Audit note |
|---|---|---|
| Application shell | `src/App.tsx` | Sidebar, top bar, breadcrumb, workspace state and page composition live in the main composition component. |
| Global styling | `src/presentation/styles.css` | One large stylesheet (~31.3 KB) contains shell, pages, forms, tables, notices, responsive rules and later contrast overrides. |
| Brand mark | `src/App.tsx`, `public/allergenops-icon.svg` | Wordmark is text-based; sidebar mark is a single letter. App icon uses a generic warning-triangle motif. |
| Navigation icons | CSS pseudo-elements in `styles.css` | Several icons are improvised from borders and box-shadows; visual weight and recognisability are limited. |
| Dashboard | `OverviewPage` in `src/App.tsx` | Five metric tiles, a review-workload panel and a recent-records table. |
| Ingredient registry | `IngredientsPage`, `IngredientCreateForm`, `IngredientRevisionForm` | Table-centric registry and dense form patterns. |
| Recipe workflows | `RecipesPage`, recipe forms and `RecipeAllergenResults` | Important calculation and uncertainty information needs stronger hierarchy. |
| Human review | `ReviewQueue` | Consequential review actions are present; visual prioritisation can be clearer without changing action semantics. |
| Cross-contact | `CrossContactPage` | Rich operational record and filtering surface; needs a clearer distinction between lifecycle state, source, stage and scope. |
| Exports | `ExportCenterPage` | Output actions and explanation can be organised with stronger task hierarchy. |
| Backup and restore | `DataManagementPage` | Destructive restore action needs especially clear visual separation and confirmation hierarchy. |
| Failure to initialise | `PersistenceUnavailable` in `src/main.tsx` | Uses inline styles instead of the shared design system. |
| Browser metadata | `index.html`, `public/manifest.webmanifest` | Theme colours and app icon are coupled to the current visual identity. |

## 3. Findings

### P0 — Brand identity is not ownable

- The sidebar brand mark is a plain letter and the wordmark is styled text.
- The installed app icon is a conventional warning triangle. It communicates hazard in a generic way, not the product's actual work of tracing ingredient evidence, recipe composition, allergen assertions and operational controls.
- There is no documented visual rationale, logo construction, symbol family, illustration language or icon specification.
- The existing dark-green/grey palette is plausible for food operations but is not, by itself, a distinctive identity.

**Required response:** develop an ownable identity system in UI-02. Do not merely recolour the current logo or replace the triangle with another stock-like symbol.

### P0 — Generic dashboard grammar

- The fixed dark sidebar, pale background, white bordered cards and small all-caps labels are familiar admin-template patterns.
- The five equal metric cards give each number similar visual weight, regardless of operational importance.
- The workload panel is a simple three-row list with letter markers; it does not yet make risk, review priority or next action visually legible.
- The recent-records table is useful but has little editorial or information-design character.

**Required response:** establish a stronger page composition and data hierarchy. Use visual emphasis only where it reflects operational priority, not as decoration.

### P1 — Typography and density lack a deliberate system

- The root font stack names DM Sans and DM Mono, but the inspected `index.html` does not load or declare these fonts. In the absence of locally available fonts, the browser falls back.
- Small type is used widely: labels, table cells, helper text and buttons frequently sit around 9–11 px.
- Headings, data values, metadata and supporting text need a more deliberate typographic scale.
- The monospaced face is applied to many labels and numeric values, but its role is not defined as a coherent information-design rule.

**Required response:** select a dependable font strategy compatible with the offline-first distribution model; define type roles, minimum readable sizes, line lengths and numeric treatment. Do not introduce a remote font dependency that silently degrades offline operation.

### P1 — CSS architecture has accumulated overrides

- `styles.css` is a single ~31.3 KB file with unrelated page concerns grouped together.
- The file includes later appended contrast corrections that override earlier muted text values.
- Component styling is coupled to global class names and broad selectors.
- The inline error-screen styling in `main.tsx` bypasses the shared presentation layer.

**Required response:** introduce design tokens and organise styles by foundations, shell and component/page concerns. Consolidate duplicate declarations and preserve the current contrast improvements. Avoid a risky wholesale rewrite that changes behaviour at the same time as appearance.

### P1 — Iconography is not a coherent system

- Navigation symbols are partly built with CSS pseudo-elements and box-shadows.
- Workload categories use single letters (I/R/C), not a consistent set of meaningful pictograms.
- There is no documented icon grid, stroke weight, optical size or semantic mapping.

**Required response:** create a small purpose-built icon family for the product's recurring concepts. Icons must remain legible at working sizes and must not replace explicit text labels.

### P1 — Operational risk hierarchy needs more precision

- Generic status pills communicate a state but do not consistently distinguish evidence confidence, workflow lifecycle and risk.
- The product must preserve the semantic difference between `UNKNOWN`, `CONTAINS`, `MAY_CONTAIN` and `ABSENT_VERIFIED`.
- Review-required, unverified, rejected, active and retired states belong to different workflow contexts and should not be flattened into one decorative colour system.
- Restore is destructive and must remain visibly more consequential than an ordinary export action.

**Required response:** design separate semantic visual vocabularies for allergen assertions, record lifecycle, review priority and system state. Never communicate allergen state by colour alone; pair colour with text and/or a stable symbol. Preserve explicit human-review requirements.

### P1 — Forms and tables are functional but visually undifferentiated

- Registries, evidence forms, recipe composition and cross-contact records rely on repeated bordered rectangles.
- Long forms have limited section-level navigation and weak distinction between core fields, evidence fields and the 14 allergen assertions.
- Tables need better row rhythm, column alignment, density controls where justified, and a clearer treatment of expanded record details.
- Search/filter/sort controls are functionally shared, but the toolbar hierarchy is visually basic.

**Required response:** create reusable field groups, evidence panels, allergen-state rows, table patterns and filtering controls. Prioritise scanning and error prevention over decorative card layouts.

### P2 — Responsive behaviour is mostly breakpoint-driven compression

- At mobile widths, the sidebar becomes a horizontal scrolling navigation strip and hides the local database footer.
- Tables are placed in horizontal overflow containers with a fixed minimum width.
- Several dense form grids collapse to one column, but the interaction model of wide records and long allergen lists still needs device-level review.
- The current source contains responsive rules, but source inspection alone does not establish that all workflows are comfortable on real devices.

**Required response:** review task flows at narrow widths, not just the shell. Ensure focus, action visibility, horizontal scrolling and touch targets remain usable.

### P2 — Motion and interaction feedback are under-specified

- Existing transitions are mostly short colour transitions on navigation and buttons.
- The interface has reduced-motion and forced-colour accommodations in the stylesheet, which must be retained.
- There is no unified motion specification for drawers/forms, expanded details, notices, loading and completion feedback.

**Required response:** define a restrained motion system with immediate feedback, no motion that obscures safety-critical changes, and full reduced-motion support.

### P2 — Visual language does not yet explain the product's operational model

The product is more than a generic record manager. Its distinguishing concepts are traceable supplier evidence, versioned ingredients, recipe dependency calculations, human review, cross-contact controls and offline-local records. The current presentation gives these concepts similar visual treatment to ordinary CRUD data.

**Required response:** use visual structure to teach the operator how evidence, calculation, review and operational controls relate. The interface must not imply certification, guaranteed absence or automated approval.

## 4. Existing strengths and constraints to preserve

1. Domain logic is independent of React; keep that boundary intact.
2. Local IndexedDB persistence and offline app-shell behaviour are product requirements.
3. Existing page workflows and hash navigation are functional foundations, not disposable prototypes.
4. Explicit status labels, uncertainty disclosures, review actions and destructive restore confirmation must remain.
5. Existing responsive, reduced-motion, forced-colour and keyboard-focus accommodations must be preserved or improved.
6. The product currently has no account-based workspace or cloud sync. The visual redesign must not imply either.
7. The interface currently uses English copy. UI-01 does not introduce localisation or change product language scope.

## 5. Visual redesign requirements for subsequent phases

### Brand and visual direction (UI-02)
- Define a distinct AllergenOps brand idea rooted in operational traceability and food preparation workflows.
- Deliver primary wordmark, compact mark, app icon, monochrome variants and clear-space/minimum-size rules.
- Establish palette roles for canvas, surfaces, text, borders, primary action, focus, warning, danger, success and allergen states.
- Specify typography, icon style, illustration approach and graphic motifs.
- Avoid generic SaaS gradients, gratuitous glass effects, stock illustrations, emoji-as-icons and decorative data visualisations.

### Design system (UI-03)
- Tokens for colour, typography, spacing, radii, elevation, borders and motion.
- Foundations: typography, focus, interaction states, responsive grid and surface hierarchy.
- Components: buttons, inputs, selects, status/state indicators, notices, tabs/navigation, tables, empty states, evidence blocks and confirmation patterns.
- Semantic state mapping documented independently of component appearance.

### Shell and page redesign (UI-04 to UI-06)
- Recompose navigation and page headers.
- Rebuild dashboard information hierarchy around operational priorities.
- Redesign registries, recipe calculations, review queue, cross-contact, exports and backup/restore as related but distinct work surfaces.
- Keep workflows recognisable and minimise unnecessary interaction changes.

### Quality gate (UI-07 to UI-10)
- Check desktop and mobile layouts at representative viewport widths.
- Keyboard-only operation, visible focus, contrast, forced-colour and reduced-motion checks.
- Test empty, populated, long-content, error, loading, disabled and success states.
- Regression-test create/revise/review/calculate/export/backup/restore and offline reload.
- Run typecheck, unit tests, production build and browser-level checks before a new release candidate.

## 6. Risk register

| Risk | Consequence | Mitigation |
|---|---|---|
| Visual work changes workflow semantics | Operator mistakes or loss of traceability | Separate presentation refactor from domain/application logic; regression tests for consequential flows. |
| Colour becomes the only state cue | Misinterpretation and accessibility failure | Text labels and stable symbols accompany every semantic colour. |
| Remote assets/fonts become required | Degraded first load or offline experience | Prefer bundled/local assets and verify offline behaviour. |
| Redesign increases card/box count | More visual noise and lower information density | Use layout, typography and grouping before adding containers. |
| Mobile layout only hides/overflows content | Important actions become difficult to reach | Test complete task flows at narrow widths. |
| New graphics imply certification or guaranteed safety | Misleading product representation | Keep claims operational and evidence-based; no certification seals or safety guarantees. |

## 7. UI-01 completion checklist

- [x] Inspect application shell and navigation.
- [x] Inspect global stylesheet and responsive/accessibility rules.
- [x] Inventory dashboard and all principal workflow surfaces.
- [x] Inspect logo, app icon and browser theme metadata.
- [x] Identify brand, typography, component and CSS architecture gaps.
- [x] Record constraints and quality gates for redesign.
- [ ] Capture and review current screenshots at desktop and mobile breakpoints.
- [ ] Perform live browser interaction review against representative data.

**Evidence limitation:** this audit is based on source and repository assets. No live browser session, screenshot capture or physical-device interaction was performed as part of UI-01. The final two checklist items remain open and should be completed before UI-02 is treated as fully evidenced.

## 8. UI-01 exit decision

The codebase is ready for a deliberate design phase, but not for cosmetic patching. UI-02 should begin with a written creative direction and identity brief, informed by the findings above. No application code or runtime behaviour was changed in this audit.
