# Domain invariants and approval gate

1. Every recipe line references an exact immutable ingredient or sub-recipe revision.
2. Quantities and units must be valid; quantity must be finite and strictly positive.
3. A missing dependency or missing allergen assertion is UNKNOWN, never ABSENT_VERIFIED.
4. CONTAINS and MAY_CONTAIN remain semantically distinct.
5. A recipe cannot be approved while dependencies are unresolved, ingredient revisions are not VERIFIED, the calculation version is stale, the allergen snapshot is incomplete, or any category is UNKNOWN.
6. Approval is a workflow action requiring a human reviewer; the domain guard only evaluates preconditions and does not itself persist approval.
7. Ingredient status and evidence freshness policies require application-layer orchestration and must not be inferred by the aggregation function.
8. Cross-contact assessment is independent of ingredient composition and is not included in the aggregation calculation.
9. Ingredient and recipe revisions are immutable snapshots. A change creates a new revision; it never edits a historical revision.
10. A changed ingredient creates proposed revisions for all reachable dependent recipes in the active catalogue, including transitive parents.
11. Every proposed recipe revision is REVIEW_REQUIRED and has no inherited allergen calculation snapshot.
12. The change-impact planner is pure. Persistence of all proposed revisions and audit events must be atomic at the application layer.

This gate is deliberately conservative. It is not a regulatory certification or a cross-contact safety assessment.

13. Ingredient verification requires an explicit, evidence-scoped assertion for each of the 14 regulated allergens and records the reviewer and timestamp.
14. Ingredient and recipe rejections require a reason; only pending review revisions can be approved or rejected.
15. Recipe submission requires a current complete calculation and resolved dependencies; UNKNOWN allergen states may be reviewed but never approved.
16. Review transitions return a new revision value and a separate event; durable append-only persistence is an application-layer responsibility.
