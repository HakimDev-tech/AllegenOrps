# Ingredient revision and change impact

## Creating an ingredient revision

A changed supplier specification or ingredient declaration creates a new `IngredientRevision`. The stable `ingredientId` is retained, the revision ID is new, and the version increments by one. New revisions always start as `UNVERIFIED`; verification evidence and approval are never inherited from the previous revision.

Use `createNextIngredientRevision(previous, draft)`. It validates the candidate with the ingredient schema and throws a typed `DomainError` for invalid input.

## Planning downstream impact

`planIngredientChangeImpact` is a pure planning function. The application layer supplies the immutable graph, the exact previous ingredient revision ID, the newly created ingredient revision, the exact current recipe revision IDs defining the active catalogue, one new UUID for every impacted recipe revision, and a creation timestamp.

The planner traverses the reachable dependency graph, detects cycles and missing dependencies, identifies direct and transitive dependants, and creates proposed recipe revisions in dependency-first order. Each proposed revision points to the new ingredient revision and to any proposed replacement sub-recipe revisions.

## Atomic persistence and concurrency

`reviseIngredientAndPropagate` captures a snapshot of every stored recipe revision used to build the plan: revision ID, recipe aggregate ID, version, status and dependency lines. The repository compares that complete snapshot against the recipe store inside the same read-write transaction that persists the change.

If a recipe revision is added, removed or its dependency graph/status changes after planning, the transaction aborts. This includes a newly created recipe that references the ingredient but was not present in the original plan. The transaction also checks the source ingredient's expected version/status and every impacted recipe's expected revision, version and status.

Only after all preconditions pass does the transaction add the new ingredient revision, every proposed dependent recipe revision and the single `INGREDIENT_CHANGE_IMPACT_APPLIED` audit event. A conflict or duplicate key rolls back the entire set.

## Safety properties

- Existing ingredient and recipe objects are never mutated.
- Previously approved recipe snapshots remain approved and unchanged.
- Proposed recipe revisions are always `REVIEW_REQUIRED`.
- Proposed allergen snapshots are cleared; old calculations are not copied into a changed recipe.
- The planner never approves, persists, or supersedes a revision.
- Missing dependencies and cycles fail closed.
- Exact revision references are preserved unless explicitly replaced in the plan.
- The complete graph snapshot prevents newly added or changed recipe dependencies from escaping propagation.
- Audit event and all revision writes commit or roll back together.

## Important boundary

The list of current recipe revision IDs is an explicit application-layer input. The domain module does not guess which revision is current, because historical revisions must remain immutable and may still be referenced for audit. The planner is not itself a transaction or audit log.
