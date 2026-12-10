# UI-17 — Chain-of-Custody Folio

## Intent
A structural visual redesign of the existing AllergenOps application. The visual system treats records as accountable operational dossiers rather than generic SaaS dashboard widgets.

## Implemented in this increment
- Rebuilt the application shell into a fixed Folio Index Spine, four numbered navigation chapters, a contextual folio header, and a persistent Local Vault status block.
- Vault status is derived from the existing IndexedDB loading state. No backup timestamp is fabricated because the shell does not currently expose one.
- Re-composed the Overview as an operational briefing with an attention ledger, custody snapshot, register index, and recent record activity.
- Replaced the previous Tactile Editorial Minimalism layer with the Chain-of-Custody Folio token and component system.
- Applied the visual language to existing ingredient, recipe, review, cross-contact, export, data-management, and settings surfaces using their actual component selectors.
- Added high-contrast evidence-state patterns, rectilinear workflow stamps, restrained transitions, and reduced-motion / forced-colors handling.

## Existing product boundaries
The current application exposes eight hash routes: Overview, Ingredients, Recipes, Reviews, Cross-contact, Exports, Data & backup, and Settings.
Supplier evidence is represented in the ingredient/evidence workflow; calculation and revision details are presented in the recipe workflow. They are not separate top-level routes today.
This increment does not invent new routes, mock records, supplier-document previews, or capabilities absent from the current source.

## Preserved behavior
- Existing React router/hash navigation and page composition.
- Existing domain models, repositories, IndexedDB persistence, calculation engine, review use cases, revision semantics, CSV/PDF exports, backup/restore, and workspace preferences.
- Existing form handlers and record actions.

## Design system
- Warm paper, ink, recessed wells, ruled separators, and asymmetric editorial hierarchy.
- Serif display headings, sans-serif operational copy, and monospaced identifiers / numeric metadata.
- Rectilinear verification and workflow states.
- Allergen evidence states remain separate from workflow lifecycle states; symbols, labels, borders, and pattern treatment supplement color.
- Motion is limited to short state feedback and page arrival; reduced-motion preferences are respected.

## Validation status — latest implementation commit
- Dependency audit: passed.
- TypeScript typecheck: passed.
- Unit tests: passed.
- Production build: passed.
- Chromium browser smoke: passed for startup, IndexedDB schema, all eight routes, saved preferences, 375px horizontal overflow, and uncaught browser exceptions.
- Release archive assembly, required-file verification, and checksum verification: passed.

Full keyboard traversal, formal WCAG contrast audit, and manual visual review remain unclaimed.
