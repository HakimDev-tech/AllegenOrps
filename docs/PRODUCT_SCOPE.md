# AllergenOps V1 — frozen product scope

**Product:** offline-first operational recordkeeping and change-control workspace for one independent food establishment.
**Regulatory reference profile:** England, 14 regulated allergen categories.
**Release posture:** technical preview / release candidate; not authorised for paid operational use.

## Included in V1
- Ingredient records, supplier references, evidence references and operator-entered allergen assertions.
- Explicit human review of ingredient revisions.
- Versioned recipes and sub-recipes referencing exact ingredient/recipe revisions.
- Deterministic propagation across the 14-category England reference profile.
- UNKNOWN-preserving calculation; missing or insufficient information is never interpreted as absence.
- Recipe review and approval workflow with immutable approved snapshots.
- Separate, versioned, operator-maintained cross-contact register.
- Ingredient, recipe-matrix and cross-contact CSV exports.
- Printable internal recipe/allergen matrix and browser print-to-PDF.
- Validated JSON workspace backup and restore.
- Local browser persistence using an encrypted IndexedDB snapshot.
- Installable static web application shell that can load offline after successful first online installation.

## Explicitly excluded
- PPDS, prepacked-food, menu or consumer-label generation.
- Legal advice, regulatory certification, compliance guarantees or food-safety certification.
- Supplier-document authentication or independent verification.
- Laboratory analysis, chemical estimation or sulphite-threshold calculation.
- Automatic cross-contact risk scoring, cleaning validation or control-effectiveness testing.
- Medical advice or guarantees that food is free from allergens.
- POS, orders, inventory accounting, invoicing or procurement.
- AI inference, automatic approval or automatic legal-exemption interpretation.
- Cloud synchronisation, central accounts, hosted backups, multi-site collaboration or server-side workspace storage.
- Tamper-proof audit evidence, external timestamping or legal non-repudiation.

## Jurisdiction boundary
The only V1 reference profile is GB-ENG-FSA-14, version 1. Do not market it as covering Scotland, Wales, Northern Ireland, the EU, the USA or any other jurisdiction. Each additional jurisdiction requires a separately reviewed profile, data-model assessment, tests and specialist sign-off.

## Operator responsibilities
The food business remains responsible for obtaining current supplier information, checking its accuracy and scope, recording actual recipes and substitutions, managing cross-contact through its own procedures, training staff, and communicating accurate allergen information to consumers through the legally appropriate channel.

AllergenOps records operator-entered information. A stored document reference is not proof that the document is authentic or current. A VERIFIED workflow state records that a person reviewed a record; it does not certify the underlying facts.

## Approved product description
“AllergenOps is a local-first workspace for recording supplier evidence, maintaining versioned recipe allergen matrices and reviewing changes before they reach the kitchen. V1 uses an England 14-category reference profile and stores workspace data locally in the browser.”

Use this description with the limitations above. Do not broaden its claims.

## Completion status
The V1 feature scope is frozen. This document defines what the product is and is not; it does not assert fresh CI success, specialist regulatory approval, legal clearance, or permission to sell. Release evidence and outstanding external approvals are tracked in RELEASE_CANDIDATE.md.
