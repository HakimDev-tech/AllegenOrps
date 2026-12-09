# AllergenOps — Application Shell (UI-04)

**Status:** First shell integration implemented; browser review pending  
**Branch:** `design/ui-04-app-shell`  
**Parent:** UI-03 — Design system foundations

## 1. Scope

UI-04 integrates the Trace Ledger identity into the application frame and refines the persistent navigation shell.

### Implemented
- Replaced the placeholder initial with the original AllergenOps SVG mark.
- Updated the wordmark and supporting brand line.
- Replaced CSS-drawn pseudo-icons with consistent inline SVG navigation icons.
- Refined the dark ink sidebar, active navigation treatment, count markers and local-data footer.
- Refined topbar surfaces and metadata treatment.
- Updated browser favicon, installed-app icon reference and theme colours to the new identity.
- Preserved the skip link, semantic navigation, `aria-current`, text labels and responsive horizontal mobile navigation.

## 2. Interaction and data boundary

No navigation destinations, hash routing, record counts, local-storage semantics, database state, workflow behaviour or business rules were changed.

The local database indicator remains a status label, not a cloud-sync claim. The application remains offline-first and device-local.

## 3. Responsive behaviour

- Desktop: fixed left rail with persistent navigation and local-data footer.
- Tablet: narrower left rail.
- Mobile: compact brand header and horizontally scrollable navigation; main content remains full width.

CSS breakpoints are inherited from the existing shell and refined with scoped overrides. Actual device and viewport verification is still required.

## 4. Accessibility constraints

- Inline SVG icons are decorative and hidden from assistive technology; every link retains a text label.
- Active route retains `aria-current="page"`.
- Skip link remains available.
- Focus visibility and forced-colours outlines are preserved.
- Navigation counts remain text, not colour-only indicators.

Manual keyboard, screen-reader, zoom and Windows High Contrast checks remain open.

## 5. Acceptance criteria

- [x] Replace placeholder brand mark with the original SVG asset.
- [x] Integrate consistent navigation iconography.
- [x] Align browser and installed-app identity references.
- [x] Preserve semantic navigation and local-only messaging.
- [x] Keep mobile navigation responsive.
- [ ] Review desktop/tablet/mobile screenshots and actual browser rendering.
- [ ] Test every navigation destination with keyboard and touch.
- [ ] Validate favicon and installed-app icon in supported browsers.
- [ ] Confirm no horizontal overflow at 320 px viewport width.

## 6. Regression boundary

No domain, application use-case, persistence, IndexedDB, calculation, review, export or data-management implementation files are modified.
