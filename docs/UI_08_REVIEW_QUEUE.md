# UI-08 — Review queue workbench

## Scope
Reframe the human review page as a decision workbench with separate ingredient-verification and recipe-approval workstreams.

## Interface changes
- Summary strip for pending ingredient and recipe decisions, plus ingredient evidence-field completeness.
- Filter tabs for all work, ingredient verification, and recipe approval.
- Search across ingredient name, supplier, evidence source, allergen state, recipe name and component references.
- Oldest pending revisions appear first within each workstream.
- Ingredient cards expose assertion coverage, source/scope completeness and an expandable 14-category evidence matrix.
- Recipe cards expose composition counts, calculation snapshot coverage and a separate human-decision state.
- Rejection requires a non-empty reason; success and failure feedback remain explicit.

## Preserved behavior
- The same pending selectors from the application shell feed the queue.
- Existing verify, approve and reject use cases are unchanged.
- Repository dependencies and event IDs remain unchanged.
- Recipe allergen results continue to use the existing calculation result component.
- No domain types, approval constraints, verification rules, persistence or calculation logic changed.

## Safety semantics
- Field completeness is not evidence validity or ingredient verification.
- A 14/14 recipe snapshot is not approval.
- The existing use cases remain authoritative for approval eligibility and rejection behavior.
- No automated decision or certification language is introduced.

## Validation
- CI typecheck, unit tests and production build.
- Manual checks for filters, search, empty states, evidence expansion, calculation expansion, required rejection reasons, duplicate-action prevention, and refresh after decisions.
- Keyboard-only, narrow viewport and forced-colours review remain required.
