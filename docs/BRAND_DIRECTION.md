# AllergenOps — Brand Direction (UI-02)

**Status:** Proposed identity direction and first vector mark  
**Scope:** Brand strategy, visual principles, core palette, typography strategy and symbol asset.  
**Baseline:** Product architecture and UI-01 audit; no domain, persistence or workflow changes.

## 1. Brand premise

AllergenOps is an operational evidence and traceability workspace for food businesses. Its central job is to connect supplier information, ingredient revisions, recipe composition, human review and cross-contact controls into records an operator can inspect.

The brand should therefore communicate **structured evidence, continuity and operational clarity** — not generic food imagery, medical authority, certification or a promise of safety.

### Brand idea: The Trace Ledger

A trace ledger is a visual and verbal system built around three connected ideas:

1. **Record:** information is captured with a source and a date.
2. **Connection:** ingredient evidence informs recipes and operational controls.
3. **Review:** consequential assertions remain inspectable and subject to human judgement.

The identity uses a restrained ledger/trace motif: a stable vertical reference line with three unequal record rails and terminal points. The geometry is deliberately abstract. It avoids literal leaves, plates, chef hats, shields, warning triangles, checkmarks and stock database symbols.

## 2. Positioning and voice

**Positioning statement**

AllergenOps helps food operators organise ingredient evidence, understand recipe-level allergen information and maintain reviewable operational records in one local workspace.

**Brand attributes**
- Exact, not alarmist.
- Operational, not clinical.
- Evidence-led, not authority-claiming.
- Calm under pressure.
- Practical and inspectable.

**Copy rules**
- Prefer explicit terms: “evidence”, “source”, “review required”, “not verified”, “last updated”.
- State uncertainty directly; never soften UNKNOWN or MAY_CONTAIN into reassuring language.
- Do not use “certified”, “guaranteed allergen-free”, “compliant by default” or equivalent claims.
- Avoid marketing superlatives and vague AI-style phrases such as “seamless”, “revolutionary” and “next-generation”.

## 3. Visual principles

### Composition
- Prefer editorial page hierarchy, aligned data columns and purposeful whitespace over repeated floating cards.
- Use a strong page title, concise contextual sentence and one clear primary action.
- Group records by operational relationship: source evidence, ingredient, recipe, review and control.
- Use borders to clarify structure, not to wrap every piece of content.

### Graphic language
- Use the trace-ledger rails as a subtle structural motif in brand surfaces and selected empty states.
- Use fine rules, compact index markers and aligned metadata where they improve scanning.
- Do not use decorative charts, food photography or illustrations as substitutes for operational information.
- Icons must be consistent line icons with explicit text labels beside consequential actions.

### Prohibited shortcuts
- No generic SaaS gradient, glassmorphism, glowing blobs or oversized rounded-card grid.
- No emoji as interface iconography.
- No stock food-safety clip art or certification-style seals.
- No colour-only allergen meaning.

## 4. Core colour direction

The palette is intentionally warm and low-chroma. It gives the interface a recognisable paper-and-ink character while reserving stronger signal colours for actual semantic states.

| Token | Hex | Role |
|---|---|---|
| Ink | `#17231F` | Primary text, deep surfaces, high-contrast brand field |
| Forest | `#294C3E` | Brand anchor and selected navigation/action surfaces |
| Paper | `#F2F0E7` | Main application canvas |
| Chalk | `#FBFAF6` | Raised working surface |
| Rule | `#D8D8CC` | Dividers and quiet boundaries |
| Muted | `#68736C` | Secondary text; verify contrast before use at small sizes |
| Rust | `#B85E3C` | Limited brand accent, not a default danger state |
| Ochre | `#B88736` | Limited editorial accent, not a substitute for warning semantics |

**Important separation:** these are brand/foundation colours, not the final allergen-state palette. UI-03 must define the semantic mapping for `UNKNOWN`, `CONTAINS`, `MAY_CONTAIN` and `ABSENT_VERIFIED` separately, with text and/or symbols in addition to colour. It must also distinguish evidence confidence, workflow lifecycle, review priority and system status.

## 5. Typography strategy

Use a local-first system stack. Do not introduce a remote font request or a runtime dependency on an external font service.

- **Interface and body:** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
- **Data and identifiers:** `ui-monospace, "Cascadia Code", "Segoe UI Mono", monospace`, used selectively for IDs, timestamps and aligned numeric values.
- **Editorial accent:** use typographic scale, weight and spacing rather than adding a decorative display font.

Minimum targets for UI-03:
- Body text: 14–16 px depending on density.
- Table content: target 13–14 px; do not default to 9–11 px.
- Helper text: normally at least 12 px with verified contrast.
- Labels: 11–12 px minimum; avoid long all-caps labels.
- Focus and disabled states must remain legible at all zoom levels.

## 6. Symbol specification

The first symbol asset is `public/brand/allergenops-mark.svg`.

Construction:
- A vertical reference rail anchors the mark.
- Three horizontal records branch from it.
- Unequal rail lengths create a recognisable rhythm rather than a generic list icon.
- Terminal nodes represent traceable endpoints, not approval or certification.

Usage:
- Use the symbol alone only where space is constrained (app icon, compact navigation).
- Pair it with the text wordmark “AllergenOps” in normal brand placements.
- Maintain clear space at least equal to the symbol's rail thickness.
- Do not rotate, skew, add gradients, add shadows or place it inside a warning triangle.
- On dark surfaces, use a single light monochrome version; do not invent extra state colours.

The mark is an initial direction, not a claim of trademark clearance. Trademark, marketplace and third-party rights review remain part of commercial/legal preparation.

## 7. Product claims and visual safety constraints

The brand must not imply that AllergenOps:
- certifies a food business or product;
- replaces a competent human review;
- guarantees the absence of an allergen;
- generates a legally sufficient consumer label;
- synchronises records to a cloud workspace.

Visual treatment must reinforce the actual product model: local records, traceable evidence, calculated information with explicit uncertainty, human review and operator-controlled exports.

## 8. Acceptance criteria for UI-02

- [x] Establish one coherent brand premise and visual direction.
- [x] Define positioning, attributes, voice and prohibited claims.
- [x] Define initial palette roles and typography strategy.
- [x] Create a first original, scalable vector symbol.
- [ ] Review the symbol at 16, 24, 32 and 64 px in light and dark contexts.
- [ ] Validate the mark in the real application shell and installed-app icon.
- [ ] Complete trademark and asset-rights checks before commercial publication.

UI-02 defines the direction and first asset. It does not yet integrate the new identity into the running application. That integration belongs to the shell and design-system implementation phases.
