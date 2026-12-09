# UI-15 — Calculation snapshot accuracy

## Finding
The recipe register previously treated any snapshot with 14 entries as complete. That did not prove the entries represented 14 distinct regulated allergen categories or that the snapshot used the current calculation engine version. The application review use case already independently rejected stale or mismatched snapshots, but the UI could still display them as complete and expose the submit action.

## Implementation
- Added `isCurrentCalculationSnapshot` as a presentation helper.
- A current snapshot now requires the current calculation engine version, exactly 14 entries, 14 distinct allergen IDs and coverage of every catalog category.
- Recipe summary counts only current complete snapshots.
- The recipe row distinguishes a current snapshot, a snapshot requiring refresh and a missing calculation.
- The submit-for-review action is exposed only when the UI readiness criteria are met. The application use case remains the authoritative check and recomputes against the current dependency graph.

## Tests
- Current engine + 14 distinct categories.
- Outdated engine version.
- Missing category.
- Duplicate category.
- Extra assertion entry.

## Regression boundary
Presentation readiness only. No domain calculations, persisted values, review decisions, recipe revisions, audit events, or export formats changed.

## Validation
Automated CI pending. Browser verification remains required.
