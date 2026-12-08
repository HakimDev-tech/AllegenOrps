# Review and approval workflow

## Purpose

This module implements deterministic domain transitions for ingredient verification and recipe review. It does not persist data; the application layer must later store the returned revision and append the returned event atomically.

## Ingredient verification

- Only `UNVERIFIED` and `REVIEW_REQUIRED` revisions may be reviewed.
- Verification requires exactly one assertion for each of the 14 regulated allergens.
- Every assertion must identify its source and evidence scope.
- Verification stamps each assertion with the reviewer ID and review timestamp.
- An ingredient may be marked `VERIFIED` while an assertion remains `UNKNOWN`; that means the declaration was reviewed, not that allergen status is known. Recipes containing unresolved allergen states remain unapprovable.
- Rejection requires a non-empty reason and produces `REJECTED`.

## Recipe review

- Only a `DRAFT` recipe can be submitted.
- Submission requires a current calculation, no unresolved dependency IDs, and a complete 14-category calculation snapshot.
- `UNKNOWN` is allowed at submission so a reviewer can inspect the issue, but it blocks approval.
- Only `REVIEW_REQUIRED` recipes can be approved or rejected.
- Approval delegates to the existing recursive approval guard, including verified ingredient dependencies, approved nested recipes, complete calculation snapshots, and freshness.
- Rejection requires a reason.

## Events and immutability

Every transition returns a new revision value and a separate review event with a distinct event ID, reviewer ID, and timestamp. Input objects are not mutated. The event is designed for append-only persistence in the later storage/audit layer; this pure domain module does not claim durable or tamper-proof audit storage.

## Boundaries

A successful ingredient verification is not a food-safety certification. It records that a reviewer checked the supplied declaration and evidence scope. Cross-contact assessment remains separate. No workflow action can infer absence from missing information.
