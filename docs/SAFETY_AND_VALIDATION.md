# Safety, data semantics and validation boundaries

## Product boundary
AllergenOps V1 is an operational recordkeeping and change-control aid for one food establishment using the England 14-category reference profile. It does not make food safe, certify recipes, guarantee allergen absence, assess medical risk, authenticate supplier evidence, validate cleaning, provide legal interpretation or replace the food business operator's procedures.

## Allergen state semantics
- **CONTAINS:** recorded source information indicates intentional presence.
- **MAY_CONTAIN:** recorded source information carries a precautionary or potential-presence warning.
- **ABSENT_VERIFIED:** a human reviewer records absence within an explicit evidence scope and date.
- **UNKNOWN:** evidence is missing, ambiguous, stale or insufficient.

Display precedence: CONTAINS > MAY_CONTAIN > UNKNOWN > ABSENT_VERIFIED. This is a display rule, not a risk score. Preserve the original source assertions and provenance.

## Calculation invariants
1. Any direct or nested CONTAINS assertion wins.
2. Otherwise, MAY_CONTAIN wins.
3. Otherwise, any UNKNOWN or missing dependency yields UNKNOWN.
4. ABSENT_VERIFIED is allowed only when every relevant dependency has an explicit verified absence.

Quantities do not cancel allergen presence. The application does not estimate sulphite concentration or apply legal exemptions automatically.

## Human review and cross-contact
- Calculation never approves a recipe.
- Approval requires explicit human review of the current revision and dependencies.
- Approved snapshots are not silently rewritten.
- Cross-contact is recorded separately from recipe composition.
- Cross-contact records describe operator-identified scenarios and declared controls; they do not calculate risk, validate cleaning or prove that controls are effective.
- An empty cross-contact register is not evidence that cross-contact is absent.

## Data and security boundaries
- Validate imported data at trust boundaries; reject malformed IDs, unsupported allergen IDs, invalid versions and broken references.
- Detect recipe cycles and validate schema/relationships before writes.
- Use atomic multi-record transactions.
- Render user-provided strings as text, not executable HTML.
- Do not store payment credentials, passwords for external services, or identifiable customer allergy/medical records.
- Workspace persistence is encrypted locally, but the browser, operating system, extensions and unlocked runtime remain in the trust boundary.
- Exported backups and browser storage require operator-controlled handling; browser storage is not a durable off-device backup.
- Local operator accounts do not establish legal identity. A local audit chain is not external timestamping or legal non-repudiation.

## Export requirements
Every operational export must identify the establishment, jurisdiction/profile version, export time and exact recipe revision where applicable. It must preserve verification status and display UNKNOWN / MAY_CONTAIN / unresolved warnings. Exports are point-in-time internal records, not consumer labels, PPDS labels, certificates or tamper-proof evidence.

## Release blockers
Any conversion of UNKNOWN to absence, lost source assertion, omitted dependency, silent approved-snapshot mutation, hidden uncertainty or unsupported regulatory claim blocks release. Specialist regulatory review and final release verification remain separate gates.
