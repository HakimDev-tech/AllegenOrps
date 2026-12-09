# UI-16 — Radical visual redesign

## Direction: The Trace Ledger

UI-16 replaces the inherited dashboard styling with a distinct editorial operations interface. The visual language is based on a field ledger: disciplined typography, ruled surfaces, strong alignment, restrained forest/ink palette, numbered operational cues and deliberately flat geometry.

## What changed

- Rebuilt the global application frame: wider dark workspace rail, sharper navigation states, revised masthead and stronger page hierarchy.
- Reworked typography and spacing from the page title through section labels, tables and controls.
- Replaced uniform rounded-card styling with ruled metric bands, ledger-like tables, flat evidence panels and clearer section boundaries.
- Reframed the overview hero and register/workload sections with more deliberate scale and composition.
- Applied a consistent visual language to ingredient and recipe registers, review queue, cross-contact, exports, backup and settings.
- Added mobile adaptations for navigation, metric bands, register summaries and review evidence.
- Preserved keyboard focus visibility, reduced-motion handling and forced-colors support.

## Scope boundary

This is a presentation-only change. It does not change domain models, allergen calculations, evidence semantics, human approval, IndexedDB, backup/restore, CSV/PDF export behavior, routing or operator preferences.

## Verification

Run the existing repository checks on this branch:

- `pnpm run typecheck`
- `pnpm test`
- `pnpm run build`

Visual review remains necessary at desktop and mobile widths. This document does not claim a browser screenshot review or accessibility audit has passed.
