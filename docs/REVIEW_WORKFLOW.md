# Review and approval workflow

## Purpose

This module implements deterministic domain transitions for ingredient verification and recipe review. It does not persist data; the application layer stores the resulting revision and event atomically.

## Ingredient verification

- Only `UNVERIFIED` and `REVIEW_REQUIRED` revisions may be reviewed.
- Verification requires exactly one assertion for each of the 14 regulated allergens.
- Every assertion must identify its source and evidence scope.
- Verification stamps each assertion with the reviewer ID and review timestamp.
- An ingredient may be marked `VERIFIED` while an assertion remains `UNKNOWN`; that means the declaration was reviewed, not that allergen status is known. Recipes containing unresolved allergen states remain unapprovable.
- Rejection requires a non-empty reason and produces `REJECTED`.
- IndexedDB re-checks the ingredient aggregate latest version and expected status in the same transaction as the review write, preventing review of an outdated ingredient revision.

## Recipe review

- Only a `DRAFT` recipe can be submitted.
- The application derives calculation version and unresolved dependency IDs from the persisted ingredient/recipe graph; callers cannot supply those values.
- Before submission or approval, the application recomputes the allergen aggregation and compares the exact 14-category result and source revision provenance with the stored snapshot.
- Calculation engine version 2 is required. Version-1 snapshots are stale and must be recalculated into a new recipe revision.
- Only the latest recipe revision can enter or complete review. IndexedDB transactions re-check the aggregate's latest version and expected status to prevent stale concurrent transitions, including rejection.
- Submission requires resolved dependencies and a complete 14-category calculation snapshot.
- `UNKNOWN` is allowed at submission so a reviewer can inspect the issue, but it blocks approval.
- Only `REVIEW_REQUIRED` recipes can be approved or rejected.
- Approval delegates to the recursive approval guard, including verified ingredient dependencies, approved nested recipes, complete calculation snapshots, and freshness.
- Rejection requires a reason.

## Events and immutability

Every transition returns a new revision value and a separate review event with a distinct event ID, reviewer ID, and timestamp. Input objects are not mutated. Lifecycle creation, recalculation, change-impact application and review transitions all write their audit event in the same IndexedDB transaction as the associated revision changes. The local audit trail is append-only through repository APIs, not tamper-proof against browser storage access.

## Boundaries

A successful ingredient verification is not a food-safety certification. It records that a reviewer checked the supplied declaration and evidence scope. Cross-contact assessment remains separate. No workflow action can infer absence from missing information.

## User interface

- The recipe editor exposes an explicit **Submit for review** action only for calculated DRAFT revisions. The application layer still validates the persisted dependency graph and exact calculation snapshot.
- The review queue exposes ingredient evidence for all 14 allergen categories and requires a deliberate verification or reasoned rejection action.
- Recipe reviewers can inspect the calculated allergen profile before approving or rejecting with a mandatory reason.
- Review actions use the local operator identifier in this preview. It is a local attribution label, not authenticated identity or a tamper-proof audit identity.
- Review decisions refresh the local workspace after the atomic revision and audit-event write succeeds.


## Cross-contact record lifecycle

Cross-contact is a separate operational register, not an extension of ingredient composition assertions. New records start as DRAFT. A human operator may activate a complete record only after entering declared control measures, a responsible person and a review due date; activation creates a new immutable revision with reviewer attribution. Revising an active record creates a REVIEW_REQUIRED revision and removes the previous review attribution. Retirement also creates a successor revision. The system records operator statements only: it does not calculate risk, validate cleaning, or certify prevention of cross-contact.
