# UI-09 — Cross-contact route register

## Objective
Reframe the cross-contact page as an operational route ledger: each record describes a potential transfer situation, its declared controls, accountability and review timing without presenting a calculated risk score.

## Interface changes
- Add a compact register summary for current revisions, active declarations, review-required records, drafts and unresolved allergen scope.
- Establish a clear route hierarchy: process stage and transfer source, record title, applicability/location, declared scenario, allergen scope, controls and accountability.
- Present the four operational facts in a responsive grid and distinguish record status from allergen-scope completeness.
- Retain search, status/stage/source/scope filters, sorting, reset behavior and latest-revision selection.
- Preserve revision history inspection, new-revision editing, human activation and retirement actions.
- Apply a dedicated presentation layer with narrow-screen and forced-colours adaptations.

## Preserved behavior
- Existing latestRecords selection and filterRegistryRecords logic remain unchanged.
- Existing create, revise, activate and retire use cases remain unchanged.
- Repository contracts, revision IDs, event IDs, status transitions, confirmation prompt and refresh callback remain unchanged.
- The existing cross-contact form fields, validation constraints, allergen selection and save behavior remain unchanged.
- No domain, application, persistence, export or calculation logic changed.

## Safety semantics
- A record is an operator-maintained description of a potential transfer situation, not a risk assessment.
- Declared controls are not verified cleaning effectiveness or proof that transfer is prevented.
- UNKNOWN allergen scope remains explicitly visible and is not converted into an absence claim.
- ACTIVE means the existing human activation workflow completed; it is not certification or a guarantee of safety.
- Review dates and responsible-person fields are declarations, not automated compliance monitoring.

## Validation
- Source-level review: presentation-only changes; existing use-case calls and filter inputs retained.
- CI typecheck, unit tests and production build must pass on this branch.
- Manual review remains required for search/facets/sort/reset, create/edit, recipe-scoped records, activation, retirement confirmation, history expansion, empty states, keyboard navigation, mobile layouts and forced-colours.
- No browser/device validation is claimed by this change.
