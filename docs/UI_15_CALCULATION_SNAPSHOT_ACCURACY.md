# UI-15 — Calculation snapshot accuracy

## Finding
The recipe register previously treated any snapshot with 14 entries as complete. That did not prove the entries represented 14 distinct regulated allergen categories or that the snapshot used the current calculation engine version. The same weaker readiness checks also remained in the review queue and export center, creating inconsistent status across the operational workflow.

## Implementation
- Added `isCurrentCalculationSnapshot` as the shared presentation readiness helper.
- A current snapshot requires the current calculation engine version, exactly 14 entries, 14 distinct allergen IDs and coverage of every catalog category.
- Recipe summary counts only current complete snapshots.
- The recipe register distinguishes current, stale/incomplete and missing calculations; submit-for-review is available only for a current snapshot.
- The review queue uses the same criterion, labels stale or incomplete snapshots accurately and disables recipe approval until recalculation. The application use case remains the authoritative check and independently recomputes against the current dependency graph.
- Export inventory and print/PDF warning logic use the same criterion, preventing duplicate or extra category IDs from being presented as a complete calculation.
- CSV generation already checked exact count, distinct IDs and full catalogue coverage; it remains aligned with the shared rule.
- Corrected CSV formula neutralization so empty and whitespace-only fields remain unchanged while formula prefixes after whitespace are still neutralized.

## Tests
- Current engine + 14 distinct categories.
- Outdated engine version.
- Missing category.
- Duplicate category.
- Extra assertion entry.
- Empty, null and whitespace-only CSV cells remain blank/unchanged.
- Formula-like CSV values with leading whitespace remain neutralized.

## Regression boundary
Presentation readiness and export warning accuracy only. No domain calculations, persisted values, review decisions, recipe revisions, audit events, or export data schemas changed.

## Validation
The first CI attempt exposed a missing closing parenthesis in a new unit test. That syntax defect was corrected. A subsequent run passed typecheck, unit tests, production build and archive verification before its final artifact-upload step was cancelled by a newer branch update. CI is running again against the latest branch head. The latest branch update has a new CI run pending. Browser verification remains required.
