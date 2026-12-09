# AllergenOps — Design System Foundations (UI-03)

**Status:** Foundation tokens and semantic state primitives implemented  
**Branch:** `design/ui-03-design-system`  
**Parent direction:** UI-02 — The Trace Ledger

## 1. Scope

UI-03 establishes reusable design foundations in CSS without changing product workflows, business rules, persistence, records, calculations or exports.

Files:
- `src/presentation/design-tokens.css` — brand, semantic, typography, spacing, shape, motion and accessibility tokens; initial state primitives.
- `src/presentation/styles.css` — imports the token layer and maps the legacy root aliases to the new foundation.

## 2. Token taxonomy

| Namespace | Purpose |
|---|---|
| `--ao-*` | Brand and neutral surfaces |
| `--state-*` | Ingredient/recipe allergen evidence state |
| `--workflow-*` | Draft, review, approved, rejected and retired lifecycle |
| `--feedback-*` | Informational, warning, danger and success feedback |
| `--font-*`, `--text-*`, `--line-*` | Type system |
| `--space-*` | 4 px base spacing scale |
| `--radius-*`, `--shadow-*`, `--border-*` | Shape and elevation |
| `--motion-*`, `--ease-*` | Interaction timing |

## 3. Non-negotiable semantic separation

Allergen evidence and workflow lifecycle are different dimensions and must not share a single status mapping.

| Evidence state | Visual treatment | Meaning constraint |
|---|---|---|
| `UNKNOWN` | Neutral slate | Evidence is insufficient or unresolved; never imply absence |
| `CONTAINS` | Restrained red | Positive evidence of presence |
| `MAY_CONTAIN` | Amber | Possible presence / precautionary evidence |
| `ABSENT_VERIFIED` | Muted green | Absence supported by the applicable verified evidence; never a guarantee |

| Workflow state | Visual treatment |
|---|---|
| Draft / unreviewed | Neutral slate |
| Review required | Amber |
| Approved / verified | Muted green |
| Rejected | Red |
| Retired | Neutral grey |

Every state must retain an explicit text label. Colour is supplemental and never the sole carrier of meaning. The verified-absence colour is not a certification or guarantee.

## 4. Typography and density

- System UI font stack: no remote font dependency or font download.
- Monospace reserved for identifiers, timestamps and tabular values.
- 12 px minimum helper text token; 13 px default small text; 15 px body text.
- 4 px base spacing scale.
- Small, restrained corner radii; no glass, gradient or decorative shadow system.

Legacy component styles still contain hard-coded values. UI-03 introduces the token foundation and root aliases; migration of individual components is deliberately staged rather than performed as a risky global replacement.

## 5. Accessibility

- Visible focus ring with a high-contrast blue token, independent of the brand accent.
- Native accent colour for controls.
- Reduced-motion support.
- Forced-colours support and explicit borders around semantic indicators.
- Semantic classes retain text labels and do not rely on hue alone.

Manual checks at 200% zoom, keyboard-only navigation, screen reader announcement order, and Windows High Contrast remain required before UI sign-off.

## 6. Usage examples

```html
<span class="allergen-state allergen-state--unknown">Unknown</span>
<span class="allergen-state allergen-state--contains">Contains</span>
<span class="allergen-state allergen-state--may-contain">May contain</span>
<span class="allergen-state allergen-state--absent-verified">Absence verified</span>

<span class="workflow-state workflow-state--review">Review required</span>
<span class="workflow-state workflow-state--approved">Approved</span>
```

Use the appropriate namespace. Never use a workflow class to represent an allergen result or vice versa.

## 7. Acceptance criteria

- [x] Token taxonomy is documented and implemented.
- [x] Brand, neutral, typography, spacing, shape and motion tokens are available.
- [x] Allergen evidence states are separate from workflow lifecycle states.
- [x] State primitives preserve explicit text and support forced-colours mode.
- [x] Existing stylesheet imports the token foundation and maps legacy root aliases.
- [ ] Verify contrast ratios with automated tooling in CI.
- [ ] Migrate existing status pills and forms to the semantic primitives.
- [ ] Validate all current pages at desktop, tablet and mobile breakpoints.
- [ ] Complete keyboard, screen-reader and high-contrast manual review.

## 8. Regression boundary

No TypeScript, domain, application, persistence, IndexedDB schema, service-worker, export or user-data files are modified in UI-03.
