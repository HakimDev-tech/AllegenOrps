# UI-10 — Export center

## Objective
Reframe exports as controlled operational documents with clear inventory, output formats, revision context and limitations. This is a presentation-only redesign.

## Interface changes
- Replace the generic export heading with a document-control workspace identity.
- Add a live inventory summary for exportable recipe revisions, ingredient revisions, latest cross-contact records, approved recipes and complete current calculation snapshots.
- Present the recipe matrix print workflow as a selected-revision document action with visible revision metadata and browser print/PDF behavior.
- Present the three CSV datasets as distinct export actions with explicit dataset identity and existing row counts.
- Improve the hierarchy and readability of interpretation, privacy and document-control limitations.
- Add responsive layouts, reduced-motion handling and forced-colours adaptations.

## Preserved behavior and safeguards
- Recipe selection and print workflow remain unchanged; the generated print document still contains the 14 allergen categories, source ingredient revisions, workflow state, snapshot warnings and separate cross-contact declarations.
- CSV generation continues to use the existing builders and `toCsv` serializer, including UTF-8 BOM, quoted cells and formula neutralization.
- CSV datasets remain separate: recipe composition, ingredient assertions and cross-contact declarations.
- Existing filename conventions, disabled states, status feedback and error handling remain unchanged.
- The snapshot inventory metric uses the same engine version and complete 14-category coverage criteria as the print document.
- No changes to export-utils, domain logic, persistence, data schema or document contents.

## Limitations
- Exports are local point-in-time documents and are not digitally signed.
- The print workflow depends on browser pop-up permissions and browser print settings.
- CSV content is plaintext operational data and must be handled under the establishment's document-control procedures.
- Recipe composition does not assess cross-contact; an empty cross-contact section is not proof that transfer is absent.
- No legal label, safety certificate or guarantee of allergen absence is generated.

## Validation
- Source-level checks confirm the existing print function, CSV builders, formula-safe serializer, HTML escaping and export error/success handling remain present.
- CI typecheck, unit tests and production build must pass on this branch.
- Manual validation remains required for browser print/PDF output, pop-up blocking, CSV downloads/opening, empty datasets, keyboard navigation, mobile layouts and forced-colours.
- No browser/device validation is claimed by this change.
