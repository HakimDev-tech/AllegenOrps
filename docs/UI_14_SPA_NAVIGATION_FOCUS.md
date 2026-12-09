# UI-14 — SPA navigation focus management

## Finding
The application updates its active page from the URL hash, but the main content region did not receive focus after a route change. Keyboard focus could remain on the previous navigation link while the visible page changed. This weakens orientation for keyboard-only users and users of assistive technology.

## Implementation
- Added a ref to the existing `main#main-content` landmark.
- Track the previous page and move focus to the main landmark only when the resolved page actually changes.
- Preserve the existing hash router, navigation anchors, page destinations, skip link and initial-load focus behavior.
- No focus movement occurs for preference updates that do not change the active page.

## Regression boundary
No route names, hash parsing, browser history behavior, data loading, persistence, domain logic or workflow actions changed.

## Validation
- Source inspection confirms the main landmark remains the skip-link target and has `tabIndex={-1}`.
- Source inspection confirms focus is moved only when `page` changes, not on initial mount.
- Automated CI and rendered browser verification are pending.

## Manual verification
- Navigate between all pages using keyboard navigation and confirm focus moves to the main landmark.
- Use browser Back/Forward and confirm focus follows the resolved page.
- Confirm initial page load does not unexpectedly steal focus.
- Confirm skip link still moves focus to main content.
- Check screen-reader announcement behavior in at least one desktop browser.
