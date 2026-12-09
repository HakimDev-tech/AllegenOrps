# UI-13 — Semantic state and interaction consistency

## Objective
Close a concrete visual-semantic mismatch found during the cross-screen review: calculated allergen states were converted directly from domain enum values to CSS class suffixes. Multi-word enum values therefore produced underscore class names while the shared design-system tokens use kebab-case.

## Implemented
- Added an explicit domain-state-to-presentation-class mapping in `RecipeAllergenResults`.
- `MAY_CONTAIN` now resolves to `.allergen-state--may-contain`.
- `ABSENT_VERIFIED` now resolves to `.allergen-state--absent-verified`.
- Calculated allergen labels now consume the semantic foreground/background tokens already defined in `design-tokens.css`.
- Preserved explicit text labels and the distinct UNKNOWN / CONTAINS / MAY_CONTAIN / ABSENT_VERIFIED meanings.
- Kept the change presentation-only; no calculation, approval, evidence, persistence or export behavior changed.

## Regression boundary
- No domain enum or stored value was renamed.
- No changes to calculation output, immutable recipe revisions, human approval gates or cross-contact semantics.
- Unknown/unrecognized presentation values fall back to the neutral UNKNOWN visual class; the visible label continues to use the existing state label fallback.

## Validation
- Source inspection confirms all four domain states have explicit presentation mappings.
- Source inspection confirms the calculated result component uses the kebab-case semantic class names.
- Source inspection confirms semantic colors reference the shared design tokens.
- Automated CI and rendered browser verification are pending for this branch.

## Manual review still required
- Inspect all four calculated states in a populated recipe result.
- Verify labels remain legible at desktop and narrow mobile widths.
- Keyboard, screen-reader and forced-colours review remain part of the global UI sign-off.
