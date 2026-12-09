# Final stabilization audit — AllergenOps V1

**Audit date:** 9 December 2026  
**Audited branch:** `design/ui-15-calculation-snapshot-accuracy`  
**Audited commit before this report:** `0250f3530e9a41df08bc1ee4a4a73493c47914e8`  
**Disposition:** CI-verified engineering candidate; not a commercial release authorization.

## 1. Current automated verification

GitHub Actions PR run [#476](https://github.com/HakimDev-tech/AllegenOrps/actions/runs/48400022105) and push run [#475](https://github.com/HakimDev-tech/AllegenOrps/actions/runs/48400014598) both completed successfully on the audited commit.

| Check | Result |
|---|---|
| Frozen-lockfile dependency installation | Passed |
| Dependency security audit | Passed — no known vulnerabilities reported |
| TypeScript typecheck | Passed |
| Unit tests | **116 tests across 16 files passed** |
| Production build | Passed |
| Release-candidate archive assembly | Passed |
| Required archive-content verification | Passed |
| Release-candidate artifact upload | Passed |

The CI artifact is named `allergenops-v1-candidate`, was uploaded by run #476, and was not expired at audit time. This proves the workflow assembled and uploaded an archive; it does not replace a separate checksum/signature and installation test of the downloaded customer package.

## 2. Code-path audit

### Persistence and concurrency

- IndexedDB schema version 3 uses additive migrations; the migration path preserves existing ingredient and recipe records while adding the required indexes and cross-contact store.
- The database connection closes on `versionchange`; blocked upgrades return a visible startup error rather than loading an unknown schema.
- Repository reads validate stored revisions with the domain Zod schemas.
- Revision writes and their audit events share IndexedDB read-write transactions.
- Successor writes check source revision/status/version preconditions in the transaction, and unique aggregate-version indexes reject duplicate versions.
- Ingredient review persistence checks the expected status and current aggregate version.
- Recipe submission/approval independently reloads the dependency graph, recomputes the current allergen aggregation, checks the stored snapshot against it, and persists only the latest recipe revision. The UI readiness helper is not the authority for approval.

### Backup and restore

- Backup format V2 is constrained to the England profile and IndexedDB schema marker 3. A supported V1 envelope is normalized through the explicit legacy migration path.
- Ingredient, recipe, cross-contact and audit records are schema-validated before restore.
- Validation rejects duplicate revision IDs, duplicate aggregate versions, duplicate event IDs/metadata keys, missing dependencies, invalid recipe references, cross-contact references to missing recipe aggregates, mismatched audit-event/revision types and cyclic nested-recipe graphs.
- The destructive replacement transaction is opened only after the complete backup has passed validation. All managed stores are cleared and replaced inside one IndexedDB read-write transaction, so a transaction failure does not intentionally leave a partially restored workspace.
- The UI rejects files larger than 25 MB before parsing and requires an explicit replacement confirmation. Invalid JSON or an invalid backup is reported without replacing existing data.
- Backups are plaintext, local files. Browser storage eviction and loss of the separately stored backup remain operational risks; the application does not provide hosted or encrypted backup.

### Offline app shell

- The generated service worker precaches the application shell, removes a partially populated candidate cache when installation fails, and does not call `skipWaiting` or `clients.claim`.
- Navigation interception is limited to the app entry points; public product/guide pages are not treated as the application shell.
- Static-asset caching is same-origin and GET-only. Arbitrary API/data requests are not cached.
- The earlier Stage 14.1 browser audit records Chromium, Firefox and WebKit checks for offline reload, IndexedDB persistence, worker update and failed-install rollback. Those are historical browser results, not a claim that the UI-15 delta was re-exercised in those browsers.

### Exports and calculation readiness

- Recipe-register, review-queue and export-center readiness use the same snapshot criterion: current calculation engine, exactly 14 assertions, 14 distinct IDs and full catalogue coverage.
- The application review use case remains authoritative and independently recomputes the dependency graph before submission/approval.
- CSV output quotes fields, uses CRLF rows, includes the UTF-8 BOM at download time, and neutralizes formula-like values after leading whitespace.
- Empty, null and whitespace-only CSV cells remain unchanged. Regression tests cover these cases and formula prefixes.
- Printable matrices keep recipe composition separate from cross-contact declarations and explicitly state the limitations of the document.

## 3. Redundant UI-16 pull request

PR #32 (`fix/ui-16-export-snapshot-consistency`) was created from an earlier UI-15 base. Its two changes—using the shared snapshot helper in the printable matrix and export-center summary—are already present on the current UI-15 head. The branch is nine commits behind and diverged from the current base. It is therefore superseded and must not be merged independently.

## 4. Browser evidence and remaining regression work

The repository's Stage 14.1 audit records successful Playwright verification on Chromium, Firefox and WebKit for the core workflows, offline reload, IndexedDB persistence, CSV/PDF output, backup/restore, responsive viewports and automated axe scans. It also explicitly leaves manual accessibility and physical-device checks open.

The UI-15 changes were subsequently covered by CI and unit tests, but the following post-UI-15 browser regressions still need a human/browser run against the exact candidate build:

1. Seed a malformed or duplicate 14-category snapshot and confirm the register, review queue, export summary and print warning all identify it as incomplete.
2. Confirm a stale/incomplete snapshot cannot be submitted or approved, and that application-layer recomputation remains authoritative.
3. Download each CSV and inspect the actual file in a spreadsheet application, including blank cells, leading-whitespace formula payloads, UTF-8 characters and quoting.
4. Open the print view, inspect page breaks and use Save as PDF.
5. Export a backup, restore it into a separate test workspace, reload, and verify records and the success notice. Also test cancellation, invalid JSON and a structurally invalid backup.
6. Repeat keyboard-only navigation and manual screen-reader checks; verify compact/comfortable density, narrow viewport, forced-colours and a physical target device.

No browser/device execution is claimed by this audit for those post-UI-15 cases.

## 5. External release gates

These cannot be closed by code changes or CI alone:

- specialist review of the England allergen reference and food-safety wording;
- validation with real supplier specifications and food-business operators;
- full source/asset provenance and chain-of-title review, including prior distributions;
- complete development-dependency licence audit and final archive reconciliation;
- approved EULA, privacy/support/refund terms and legal capacity to sell from Algeria;
- selected marketplace seller eligibility, KYC, payout, tax and Merchant-of-Record terms;
- final release-tag build, independent archive inspection and checksum publication.

Until these are resolved, do not accept paid orders or describe the product as certified, legally approved or commercially cleared.

## 6. Final disposition

**Engineering status:** current UI-15 head passes automated CI and has a release-candidate archive artifact.  
**Browser status:** historical core browser evidence exists; post-UI-15 manual regression remains open.  
**Commercial status:** not cleared for paid distribution.  
**Repository actions:** no PR merge and no manual production deployment were performed. The linked Vercel Git integration automatically created a READY preview deployment for the audited commit (unique preview alias; no production target/domain was assigned). After detecting this automatic behavior, the project's preview-deployment setting was changed to disabled to prevent future preview builds from branch pushes. The existing preview deployment was not deleted; it remains a Vercel-side artifact until removed from the Vercel dashboard.


## Repository visibility — explicit final finding

The GitHub repository metadata currently reports `private: false`. This is a release blocker if the intended distribution model requires private source. The proprietary notice does not make a public repository confidential, and changing visibility later cannot retract existing clones, forks, archives, cached copies or historical MIT permissions. The current GitHub connection does not provide an authorised repository-visibility update operation; this audit therefore records the issue rather than claiming to have changed it.

The Vercel Git integration also created a READY preview for an earlier commit. Future preview deployments were disabled in project settings, but the existing preview remains and was not deleted. No production deployment was made.
