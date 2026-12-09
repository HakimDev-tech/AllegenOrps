# UI-07 — Recipe register

## Scope
Redesign the recipe register as a formulation ledger. The page surfaces current recipe revisions, composition references, calculation snapshot completeness, and human workflow status as separate concepts.

## Preserved behavior
- Search, status filter, composition filter, sort and reset remain backed by the existing registry utility.
- Details and revision history continue to use the existing read-only record detail component.
- Calculated allergen results continue to use the existing result component.
- New revision, calculation and review submission continue to call the existing handlers and application use cases.
- No domain types, calculation rules, approval rules, persistence schemas, repository methods or export behavior changed.

## Safety semantics
A 14/14 calculation snapshot is displayed as calculation completeness only. It is not represented as evidence completeness or human approval. Workflow status remains separately visible. Existing unresolved dependency notices and action errors are retained.

## Responsive and accessibility notes
- Summary metrics collapse from a five-column ledger to a two-column layout on narrow screens.
- The register table scrolls horizontally rather than hiding operational columns.
- Table headers use explicit scopes; existing buttons retain accessible names and expanded state.
- Reduced-motion and forced-colours accommodations are included.

## Validation still required
- GitHub Actions typecheck, tests and production build.
- Browser interaction checks for filters, sort, details/history, profile expansion, revision creation, calculation and submission.
- Desktop and narrow viewport review, keyboard-only navigation and forced-colours inspection.
