# Stage 14.1 — Technical release-readiness audit

**Date:** 2026-12-09  
**Branch:** `fix/14-1-service-worker-update-race`  
**Base commit:** `cb903039508f4d7bb01d454c9cfa0d0a02c50520`  
**Result:** Technical checks passed after the corrections below. This is not production authorization.

## Environment
- Node.js 24.22.3 (satisfies the repository engine range)
- pnpm 10.34.9 (same version configured in GitHub Actions)
- Vite 7.3.7
- Chromium 159, Firefox 159, WebKit 27.2 (Playwright)

## Build and dependency integrity
- `pnpm install --frozen-lockfile`: passed; lockfile unchanged.
- `pnpm run typecheck`: passed.
- `pnpm test`: 16 test files, 113 tests passed.
- `pnpm run build`: passed.
- `pnpm audit`: no known vulnerabilities found.
- `git diff --check`: passed.
- Production output: 495,717 bytes total; HTML, JS, CSS, manifest, SVG icon and service worker present.
- No Google Fonts or remote font imports detected.

## Browser and PWA verification
Verified against the production Vite Preview build on `http://127.0.0.1:4173/`:
- Initial app load and all seven primary routes.
- Manifest parsed without Chromium installability errors; `standalone`, start URL `/`, scope `/`, theme/background colors and icon present.
- Service Worker registered and activated with scope `/`; second navigation controlled by the worker.
- Six expected app-shell resources present in Cache Storage.
- Offline reload returned HTTP 200 in Chromium, Firefox and WebKit.
- IndexedDB database `allergenops`, schema version 3, opened successfully; created records survived a page reload.
- Normal worker update race: old and new caches coexisted while the old client remained open; after its closure the new worker activated and the old cache was removed.
- Failed worker installation: inaccessible precache resource caused the candidate cache to be removed; the old worker and cached JS asset remained available (HTTP 200).

## Functional browser workflows
- Ingredient creation, supplier evidence capture and explicit human verification.
- Recipe creation, deterministic 14-category calculation and review submission.
- Unknown allergen data correctly blocked recipe approval; a fully asserted synthetic test fixture completed the approval path.
- Cross-contact draft creation and explicit review/activation; active record remained separate from recipe composition results.
- Ingredient, recipe-matrix and cross-contact CSV downloads contained expected records and allergen states.
- Print / Save as PDF opened a separate document containing the recipe matrix and its operational limitations.
- Workspace backup export and restore round-trip succeeded; restore confirmation remained visible after the refresh fix.
- Invalid JSON restore displayed an error and preserved existing records.

## Responsive and accessibility checks
- All seven primary routes checked at 1280×800, 768×1024 and 390×844; no horizontal document overflow detected.
- axe-core WCAG 2.1 A/AA scans: no detected violations on all seven primary routes and the ingredient, recipe and cross-contact creation forms.
- Automated scans do not replace a manual accessibility audit.

## Corrections made
1. Kept the current page mounted during background data refreshes. Previously, refresh switched to the loading view and unmounted page-local state, hiding the successful workspace-restore message although IndexedDB had been restored correctly.
2. Corrected low-contrast muted text colors and removed a redundant brand `aria-label` that overrode the visible link name. Automated axe scans now report no violations in tested states.
3. Updated setup/development documentation to use pnpm 10.34.9, matching CI and the frozen lockfile workflow.

## Remaining release gates
- Regulatory specialist review of the England allergen reference and operational wording.
- Validation with real supplier specifications and food-business operators; synthetic test fixtures are not evidence.
- Commercial/product validation and any required legal review.
- Manual accessibility review and testing on physical target devices/browsers.
- Re-run GitHub Actions after these changes are pushed. No deployment or production release is implied by this audit.
