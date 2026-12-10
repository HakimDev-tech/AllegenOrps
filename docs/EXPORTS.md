# Operational exports

## Entry point

Open **Workspace → Exports**. The export center reads the currently loaded IndexedDB snapshot. It does not upload data or call a remote service.

## Recipe allergen matrix CSV

File: `allergenops-recipe-allergen-matrix.csv`

- One row per regulated allergen category for each current recipe revision supplied to the export center (14 rows per recipe).
- Superseded recipe revisions are excluded.
- Includes stable recipe ID, exact recipe revision ID/version, workflow status, calculation engine version and creation timestamp.
- `calculation_snapshot_complete` is YES only when the calculation engine version matches the current engine and every one of the 14 allergen categories is present in the snapshot.
- Missing category assertions are exported as UNKNOWN. A missing, incomplete or outdated-engine snapshot is marked incomplete; it is never converted to ABSENT_VERIFIED. This flag describes snapshot structure and engine version, not whether underlying supplier data or dependencies remain fresh.
- Source ingredient revision IDs, resolved ingredient names/versions and source ingredient workflow statuses are retained where available. A source revision that is not VERIFIED remains visibly identified as such; an ABSENT_VERIFIED assertion must not be read as an approved recipe-level conclusion. Unresolved source references remain explicit.

## Ingredient allergen register CSV

File: `allergenops-ingredient-allergen-register.csv`

- One row per allergen category for every ingredient revision in the loaded store (14 rows per revision).
- Includes stable ingredient ID, exact revision ID/version context, supplier and brand fields, ingredient workflow status, assertion state, source reference, evidence scope, verification timestamp and reviewer attribution.
- Missing assertions are UNKNOWN. Historical revisions are retained rather than silently replaced by the latest revision.

## Cross-contact register CSV

File: `allergenops-cross-contact-register.csv`

- One row per stable cross-contact record, selecting its highest revision version.
- Includes lifecycle status, workspace/recipe scope, stage, transfer source, location, allergen scope, scenario, declared controls, responsible person, review date, evidence reference and review attribution.
- RETIRED and REVIEW_REQUIRED records remain visible with their actual status. The export does not describe declared controls as validated or effective.

## Printable recipe matrix / PDF

Select a current recipe revision and choose **Open print / Save as PDF**. The application opens a print-ready HTML document and invokes the browser print dialog. Select **Save as PDF** in the browser; the browser controls the final PDF settings and pagination.

The document contains:
1. Recipe identity, exact revision ID/version, workflow status and calculation engine version.
2. A 14-category composition matrix with each state and source ingredient revision provenance.
3. A separate cross-contact section containing matching workspace-wide and recipe-scoped declarations, with their revision IDs, status, process/source/location, scenario, declared controls, owner and review information.
4. Explicit warnings when the calculation is missing/outdated, the recipe is not approved, or cross-contact data is absent.

## CSV handling

CSV fields are quoted, embedded quotes are doubled, rows use CRLF, and a UTF-8 BOM is added for spreadsheet compatibility. Text values beginning with spreadsheet formula characters are prefixed with an apostrophe to reduce formula-injection risk. This is a defensive export measure, not a substitute for reviewing files before opening them in third-party spreadsheet software.

## Limits

- Exports are point-in-time snapshots of local records. Later edits do not update a downloaded file.
- Exports are not digitally signed, cryptographically sealed, externally timestamped or tamper-proof.
- Browser print-to-PDF is not an embedded PDF renderer; page breaks and final output depend on browser print settings.
- These documents are operational records, not prepacked-food labels, legal determinations, food-safety certificates, cleaning validation or guarantees of allergen absence.
- Composition assertions and cross-contact declarations remain separate. They must not be collapsed into one unsupported conclusion.
- Files contain business data in plaintext. Store and share them under the establishment's own access and document-control procedures.
