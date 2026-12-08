# Cross-contact register

## Purpose and boundary

The register records operator-identified potential routes by which an allergen may be transferred between products or work areas. It is separate from ingredient composition and recipe allergen aggregation. A record is an operational declaration, not a risk score, scientific assessment, cleaning validation, legal determination or guarantee that cross-contact has been prevented.

## Record scope

- **Workspace-wide**: a shared process, area, storage arrangement or equipment route that is not limited to one recipe.
- **Recipe-scoped**: a potential transfer route associated with a stable recipe aggregate ID. It follows the recipe across its revisions; it does not attach to one historical recipe revision.

Every record describes a process stage, transfer source, scenario and allergen scope. Allergen scope is explicit: selected regulated allergens, all regulated allergens, or not yet identified. An empty register or unknown scope must never be interpreted as absence of risk.

## Lifecycle

1. Create a DRAFT revision.
2. Enter the situation, declared control measures, responsible person and next review date.
3. A human operator activates the record. Activation creates a new immutable ACTIVE revision and audit event.
4. Editing an ACTIVE or REVIEW_REQUIRED record creates a REVIEW_REQUIRED successor. The previous revision and its review attribution remain in history; the new revision must be reviewed again.
5. Retire a record by creating a RETIRED successor. Historical revisions remain available.

Only the latest revision can be revised, activated or retired. IndexedDB rechecks source version/status inside the write transaction. Revision and audit writes commit atomically.

## Data quality

- Describe the observed or plausible transfer route concretely; do not infer a severity or likelihood score.
- Record measures as declared by the establishment. The software does not test their effectiveness.
- Assign a responsible person and a review due date before activation.
- Keep procedure or evidence references concise and local; the application does not upload or verify those documents.
- Revisit the record when equipment, process, storage, cleaning procedure, staff practice or relevant product handling changes.

## Limitations

The local operator identity is a placeholder, not authentication. The audit trail is append-only through application workflows but can be altered through browser storage access. Records remain on the device and are included in JSON workspace backups. The register is not a substitute for a competent food-safety assessment or specialist review.
