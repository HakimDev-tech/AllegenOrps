# UI-12 — Settings & Workspace Preferences

## Objective
Provide a settings surface for preferences the current offline-first application can actually support, without implying account, cloud, jurisdiction-management or security capabilities that do not exist.

## Implemented preferences
- **Information density:** Comfortable (default) or Compact. The selected value is applied to supported operational tables, review cards, metrics and workload rows through a root data attribute and presentation CSS.
- **Default opening page:** Overview (default), Ingredients, Recipes, Review queue, Cross-contact, Exports or Data & backup. Applied when the application URL does not specify a recognized hash route. Explicit navigation remains authoritative.

## Persistence and failure handling
- Preferences are stored separately from operational records in browser `localStorage` under a versioned key.
- No IndexedDB schema or workspace backup format change was made. Preferences are intentionally not included in JSON operational backups.
- Reads validate the stored shape and normalize unsupported values to safe defaults.
- Malformed JSON, unavailable storage and write failures do not crash the application. When a write fails, the current session still receives the selected value and the Settings page explains that it is session-only.
- Automated tests cover defaults, successful round-trip persistence, malformed JSON, unsupported values and storage write failure.

## Read-only workspace profile
The page describes the existing England 14-allergen profile, local IndexedDB storage, offline-first behavior, single local operator model and human-review boundary. These are informational, not editable settings.

## Scope preserved
- No changes to allergen catalogs, evidence, calculations, approval workflows, audit events, IndexedDB schema or backup serialization.
- No theme selector was added because a complete supported dark theme does not exist.
- No locale selector was added because the interface is not yet fully localized.
- No role, account, cloud-sync, multi-device, encryption or remote-administration controls are implied.

## Automated validation
- Preference persistence unit tests added and passed.
- GitHub Actions CI run #434 (`48396576502`) completed successfully: dependency security audit, TypeScript typecheck, unit tests, production build, release-candidate archive assembly and archive-content verification.

## Manual validation still required
- Change density and inspect operational tables at desktop and mobile widths.
- Set a default page, open the application without a hash route and verify the selected landing page.
- Verify explicit hash navigation overrides the default opening page.
- Verify preferences survive reload and storage-denied mode degrades to session-only behavior.
- Keyboard and screen-reader review; forced-colours browser check.
