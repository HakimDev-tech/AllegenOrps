# Domain invariants and approval gate

1. Every recipe line references an exact immutable ingredient or sub-recipe revision.
2. Quantities and units must be valid; quantity must be finite and strictly positive.
3. A missing dependency or missing allergen assertion is UNKNOWN, never ABSENT_VERIFIED.
4. CONTAINS and MAY_CONTAIN remain semantically distinct.
5. A recipe cannot be approved while dependencies are unresolved, ingredient revisions are not VERIFIED, the calculation version is stale, the allergen snapshot is incomplete, or any category is UNKNOWN.
6. Approval is a workflow action requiring a human reviewer; the domain guard only evaluates preconditions and does not itself persist approval.
7. Ingredient status and evidence freshness policies require application-layer orchestration and must not be inferred by the aggregation function.
8. Cross-contact assessment is independent of ingredient composition and is not included in the aggregation calculation.

This gate is deliberately conservative. It is not a regulatory certification or a cross-contact safety assessment.
