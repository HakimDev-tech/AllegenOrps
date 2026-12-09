# UI-16 — Export snapshot consistency

## Finding
The printable recipe matrix and export-center summary used a weaker, duplicated calculation-snapshot readiness check than the recipe register and CSV builder. The print view could mark a snapshot complete when all 14 categories were present alongside an extra duplicate assertion.

## Implementation
- The printable matrix now calls the shared `isCurrentCalculationSnapshot` presentation helper.
- The export-center current-snapshot summary uses the same helper.
- CSV output already enforces exactly 14 entries, unique allergen IDs and full category coverage; that behavior is unchanged.

## Regression boundary
No calculation, ingredient evidence, review workflow, persistence, or export field structure changed. Only readiness interpretation in the print view and summary was unified.

## Validation
Automated CI pending. Manual print preview / Save as PDF verification remains required.
