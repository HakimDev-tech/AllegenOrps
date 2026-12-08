# Data model

## Ingredient revision
Stable ingredient ID, revision ID/version, name, optional brand/supplier reference, composition, allergen assertions, evidence references, verification status and timestamps. Revisions are immutable.

## Allergen assertion
One assertion per allergen/category in a revision, with state, evidence/source reference, scope, verification date and reviewer. States: CONTAINS, MAY_CONTAIN, ABSENT_VERIFIED, UNKNOWN. Never reduce these to a boolean.

## Recipe revision
Stable recipe ID plus immutable revision containing ingredient lines that reference exact ingredient revision IDs, or sub-recipe lines that reference exact recipe revision IDs. Also stores quantities/units, calculated summary, calculation version and workflow status (DRAFT, REVIEW_REQUIRED, APPROVED, SUPERSEDED).

Quantities do not dilute allergen presence. A recipe with unresolved dependencies cannot be approved.

## Cross-contact revision
Separate operator-maintained, versioned register. A record has a stable record ID and immutable revision ID/version, scope (workspace or stable recipe aggregate), process stage, potential transfer source, optional location/equipment reference, allergen scope (specific IDs, all regulated allergens, or not yet identified), scenario description, declared controls, responsible person, next review date, optional evidence reference, lifecycle status and human-review attribution. Statuses: DRAFT, ACTIVE, REVIEW_REQUIRED, RETIRED. Activation requires declared controls, responsible person, review date and a reviewer/timestamp. Revising an active record creates REVIEW_REQUIRED; retirement creates a new RETIRED revision. Cross-contact records are never merged into ingredient-composition allergen calculations. No risk score, cleaning validation or safety certification is generated.

## Audit event
Event ID/type, entity and revision IDs, actor, timestamp, reason and approval reference. Append-only through normal UI workflows, not cryptographically immutable.

## Relationships
Ingredient 1:N IngredientRevision; Recipe 1:N RecipeRevision; RecipeRevision 1:N RecipeLine; each line references either an IngredientRevision or nested RecipeRevision. Evidence and audit events reference exact revisions.
