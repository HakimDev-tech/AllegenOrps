# Changelog

All notable AllergenOps changes are recorded here.

## 0.1.0 — V1 release candidate — 2026-12-09

### Added
- Offline-first ingredient and supplier-evidence records with explicit human verification.
- Recipe composition, revision-aware allergen calculation and human review workflow.
- Separate versioned cross-contact register and review/activation flow.
- CSV exports, printable recipe/allergen matrix and browser print-to-PDF.
- Validated JSON workspace backup and restore.
- Local IndexedDB persistence and production service-worker app shell.
- Product presentation page and operator guide.
- Architecture, data model, allergen reference, safety, distribution and operator documentation.
- Production runtime third-party notices and release-candidate packaging pipeline.

### Reliability and quality
- Regression coverage for service-worker lifecycle, backup/restore, review workflow, recipe revisions and cross-contact handling.
- CI: frozen-lockfile installation, TypeScript typecheck, Vitest suite and production Vite build.
- Candidate CI verification: 16 test files, 114 tests passed.

### Known limitations
- England 14-category reference profile only; jurisdiction-specific regulatory review is still required.
- Not a compliance certificate, legal advice, consumer label generator or guarantee of allergen absence.
- Supplier evidence must be obtained and checked by the operator.
- No cloud sync, hosted backup, authenticated collaboration or central account system.
- Browser storage can be cleared or evicted; operators must export and protect backups.
- Not approved for paid commercial distribution pending legal, seller, regulatory and rights-clearance gates.
