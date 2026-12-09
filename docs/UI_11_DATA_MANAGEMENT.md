# UI-11 — Data Management & Backup

## Objective
Give backup and restore operations a clear operational hierarchy, with explicit local-storage scope and a deliberate confirmation step before destructive replacement.

## Presentation changes
- Reframed the page as **Data & backup / Data control** with an explicit IndexedDB, browser-profile scope.
- Separated outbound JSON backup from inbound restore.
- Made the 25 MB restore ceiling and accepted AllergenOps JSON / England profile visible before selection.
- Added a selected-file review state showing filename and size.
- Replaced the immediate browser-native confirmation prompt with an in-page destructive confirmation panel. The operator must explicitly confirm replacement or cancel.
- Kept progress, success and error feedback exposed through status/alert regions.
- Added five concise operating-condition statements covering local storage, replacement semantics, supported format, plaintext files and audit limitations.
- Added responsive and forced-colours presentation rules.

## Preserved behavior and safety boundaries
- Export still calls `createWorkspaceBackup(database)` and `downloadWorkspaceBackup(backup)`.
- Import still reads the selected file as text and parses JSON before calling `restoreWorkspaceBackup(database, parsed)`.
- The restore service remains the authority for envelope/profile/schema validation, record-level Zod validation, uniqueness checks, dependency/reference integrity, audit-event consistency and recipe-cycle checks.
- The complete backup is validated before the persistence service opens its read-write IndexedDB transaction.
- Restore still replaces the ingredient, recipe, cross-contact, audit and metadata stores; it does not merge.
- The file-size limit remains 25 MiB (25 × 1024 × 1024 bytes).
- The existing `onRestored` callback remains responsible for refreshing the loaded workspace records.
- No changes to domain rules, backup serialization, IndexedDB schema, persistence services, or record data.

## Source-level verification
- Confirmed the page uses the existing backup service entry points and does not implement a second parser or persistence path.
- Confirmed destructive restore requires an explicit user action after file selection.
- Confirmed cancellation clears the pending file without writing to IndexedDB.
- Confirmed oversized files are rejected before they can enter the confirmation flow.
- Confirmed errors leave the selected file available for a retry; no success state is shown before the restore promise resolves.
- Confirmed the import control is disabled while export or restore is running.

## Automated validation
- GitHub Actions CI run #424 (`48395716463`) completed successfully: dependency security audit, TypeScript typecheck, unit tests, production build, release-candidate archive assembly and archive-content verification.

## Not yet validated
- Manual browser verification of export/download, valid restore, invalid JSON, incompatible backup, oversized file and cancellation.
- Keyboard-only and screen-reader review of the confirmation sequence.
- Responsive checks at narrow mobile widths and forced-colours checks in a real browser.
- Restore interruption / quota failure behavior in supported browsers.

## Product limitations shown to operators
Backups are local JSON files and are not encrypted. The local audit trail is not tamper-proof. A restore replaces the current local workspace and is not reversible through the application. Operators should export the current workspace separately before restoring if they may need it later.
