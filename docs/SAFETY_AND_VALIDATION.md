# Safety and validation

## Boundary
AllergenOps is a recordkeeping/change-control aid. It does not make food safe, certify recipes, guarantee allergen absence, assess medical risk or replace supplier checks and food-business procedures.

## State semantics
- CONTAINS: intentional ingredient presence confirmed by recorded evidence.
- MAY_CONTAIN: documented precautionary/cross-contact warning.
- ABSENT_VERIFIED: absence supported within an explicit evidence scope and date.
- UNKNOWN: evidence missing, ambiguous, stale or insufficient.

Compact display precedence: CONTAINS > MAY_CONTAIN > UNKNOWN > ABSENT_VERIFIED. This is not a risk score. Preserve source assertions and provenance.

## Aggregation
For each category, any direct or nested CONTAINS wins; else MAY_CONTAIN wins; else UNKNOWN/missing dependency yields UNKNOWN; ABSENT_VERIFIED is allowed only when every relevant dependency has an explicit verified absence. Missing assertion is UNKNOWN. Quantities do not cancel presence. No sulphite concentration estimation.

## Cross-contact boundary
The separate cross-contact register records operator-identified transfer scenarios, declared control measures, a responsible person and a review date. It is not merged into composition aggregation and does not calculate likelihood/severity, validate cleaning effectiveness, establish legal compliance or guarantee prevention. An empty register or UNKNOWN allergen scope is not evidence of absence.

## Validation and security
Validate imported data at boundaries; reject malformed IDs, unsupported allergen IDs, invalid versions and broken references. Detect recipe cycles. Use atomic multi-record transactions. Never auto-approve. Never mutate approved snapshots. Render user strings as text, not HTML. Limit import size and validate schema/relationships before writes. Do not store passwords, payment details or identifiable customer allergy/medical records. IndexedDB is not a vault. No secrets in Vite `VITE_*` variables or frontend bundles.

## Exports
Include establishment, jurisdiction/profile version, export time, exact recipe revision, verification status, unknown/unverified warnings and a clear statement that the document is operational information, not a certificate. Never hide UNKNOWN or MAY_CONTAIN.

## Release blockers
Any conversion of unknown to absent, lost assertion, omitted dependency, silent approved-snapshot mutation or hidden uncertainty blocks release. Specialist regulatory review is mandatory.
