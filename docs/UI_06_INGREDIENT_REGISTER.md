# UI-06 — Ingredient register

## Objective
Give the ingredient register an evidence-first operational hierarchy. Operators should be able to identify the current revision, supplier context, allergen assertion profile and workflow state without opening every record.

## Included
- Summary strip for current ingredient revisions, verified records, records requiring review, rejected records and UNKNOWN assertions.
- Existing search, supplier filter, workflow filter, sorting and reset behavior retained.
- Register rows expose ingredient identity, brand, supplier/reference, four allergen-state counts, current revision/date, workflow status and record actions.
- Explicit legend distinguishes allergen assertion states from workflow lifecycle.
- Expanded record details apply semantic evidence-state styling and show source ID and evidence scope.
- Responsive horizontal register scrolling, reduced-motion inherited from shared tokens, and forced-colours borders.

## Data semantics
- The list receives the latest revision per stable ingredient aggregate from the existing `latestByAggregate` selector.
- Summary workflow counts use current revision status only.
- UNKNOWN assertion count sums UNKNOWN assertions across current ingredient revisions; it is not a count of ingredients.
- Per-record assertion counts are calculated directly from the stored assertions for that current revision.
- VERIFIED is a workflow status. ABSENT_VERIFIED is an allergen evidence assertion. They are intentionally not interchangeable.
- A verified absence assertion is not a guarantee against cross-contact.
- Search still includes composition, supplier data, assertion state, evidence source ID and evidence scope.

## Boundaries
- No changes to ingredient domain types, validation, creation/revision use cases, repositories, persistence schema, evidence model or downstream recipe propagation.
- No new evidence upload, document parsing, approval, or supplier integration capability is implied.
- No claim of regulatory compliance or food-safety certification.

## Validation required
- Run `pnpm typecheck`, `pnpm test` and `pnpm build`.
- Exercise empty, populated, filtered, expanded and revision states.
- Verify long ingredient/supplier names, all four assertion states, no-evidence cases, keyboard operation, screen-reader labels and narrow viewport horizontal scrolling.
