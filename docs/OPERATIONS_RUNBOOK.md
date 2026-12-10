# Operations, recovery and clean-install runbook

## Scope

This runbook covers the static AllergenOps V1 distribution. The application has no server-side workspace database, remote account service, cloud synchronization or telemetry. Each browser origin and profile owns a separate local workspace. Do not interpret a successful installation as a food-safety certification or a security audit.

## Clean-environment installation check

Run this procedure against the exact release archive and the intended HTTPS origin, not a developer's existing browser profile.

1. Download the release archive and its adjacent SHA-256 checksum from the release artifact.
2. Verify the checksum with `sha256sum -c allergenops-v1-candidate.tar.gz.sha256` on Linux/macOS, or an equivalent SHA-256 utility on Windows.
3. Extract the archive into a clean directory. Confirm it contains `dist/`, the product guide, user guide, architecture/data/safety documentation, licence files and third-party notices.
4. Publish the contents of `dist/` to a static HTTPS origin. Do not open `index.html` using `file://`: service workers and secure-context APIs require HTTPS or localhost.
5. Use a new browser profile with no existing AllergenOps site data. Open the origin online and wait for the application shell and service worker to finish installing.
6. Create the first administrator with a unique password of at least 14 characters. Record the password in the customer's approved password manager; there is no reset escrow.
7. Create a test ingredient, save it, lock the workspace, sign in again and confirm the record and revision history remain present.
8. Export an encrypted backup using a separate passphrase. Store it outside the device and browser profile.
9. In a disposable test workspace, restore that backup and confirm the expected records are present. Never use a production workspace to test destructive restore.
10. Confirm the browser reports the expected origin, persistent-storage state and estimated usage in **Backup & restore → Storage health**.
11. Close the browser, reopen the same origin/profile and confirm sign-in and data access. Repeat once with a second tab to confirm the exclusive workspace lock.
12. Record browser name/version, OS, origin, archive checksum, date, and pass/fail results. Any failed step blocks customer handover.

A clean browser profile validates first-run behavior. It does not prove compatibility with every customer device, browser policy, endpoint protection product or storage configuration.

## Normal operating procedure

- Sign in with an individual local operator account; do not share credentials.
- Use the Lock session control before leaving a shared workstation.
- Keep the application on one stable HTTPS origin. Changing host, subdomain, scheme or port creates a different browser storage origin.
- Export an encrypted backup after material data changes and at the cadence agreed with the food business. Store at least one copy on a separately controlled device or storage service.
- Retain the backup passphrase separately from the backup file. AllergenOps does not store or recover it.
- Review supplier evidence and the operational records themselves. A stored reference is not proof that the referenced document is genuine or current.

## Storage pressure and quota exhaustion

The Storage health panel displays browser-provided estimates. Usage and quota are approximate and may change; they do not reserve capacity or predict whether the next transaction will succeed. A persistent-storage grant can reduce automatic eviction risk but cannot prevent quota exhaustion, user deletion, profile removal, disk failure or browser policy changes.

If a save reports that browser storage is full:

1. Do not close or reload the current unlocked session.
2. Do not clear site data, reset the browser profile or uninstall the browser.
3. If the workspace is still readable, export an encrypted backup immediately and verify that the downloaded file exists and has a plausible non-zero size.
4. Store the backup and passphrase separately.
5. Free unrelated storage only after a verified backup exists. Do not delete AllergenOps site data.
6. Reload the application only after storage has been freed; sign in and inspect the affected record and revision history.
7. If the encrypted snapshot cannot be committed, keep the current session open while seeking recovery assistance. Do not treat an in-memory record as durable.
8. Restore only into a disposable workspace first when validating a recovery file. Restore replaces the destination workspace; it does not merge.

The application acknowledges a business write only after its IndexedDB transaction and encrypted snapshot commit complete. A failure before acknowledgement must be treated as an uncertain operation: inspect the current records and history before retrying to avoid duplicate business actions.

## Unexpected close, crash or power loss

The page lifecycle flush is best-effort, not a guaranteed shutdown hook. The primary durability boundary is the encrypted snapshot commit awaited before a successful write is acknowledged.

After an unexpected close:

1. Reopen the same HTTPS origin in the same browser profile.
2. Sign in with the local operator account.
3. If unlock is successful, inspect the most recent records, their revision numbers and the audit history before repeating the interrupted action.
4. If audit integrity verification fails, stop operational use. Do not delete the database or attempt manual edits; preserve an encrypted backup if export remains available and escalate for recovery.
5. If the browser reports blocked/denied storage, check browser site permissions and close stale AllergenOps tabs, then retry.
6. If the database upgrade is blocked, close other tabs/windows using the same origin before retrying.
7. If the workspace cannot be unlocked, preserve the browser profile and all available encrypted backups. Do not clear site data.

An action interrupted before its success acknowledgement may or may not have reached the last committed snapshot. Always inspect before retrying.

## Backup restore procedure

1. Confirm the destination is the correct browser origin and profile.
2. Export a fresh encrypted backup of the destination if its current records may be needed.
3. Select the encrypted JSON backup and confirm the destructive replacement warning.
4. Enter the exact backup passphrase. A wrong passphrase or modified ciphertext must fail authentication.
5. Wait for validation and restore completion. Do not close the tab while the transaction is running.
6. Confirm record counts and inspect representative ingredient, recipe and cross-contact histories.
7. Confirm the audit integrity check passes after the next unlock.
8. Keep the source backup unchanged and retain it separately.

Restore replaces ingredient revisions, recipe revisions, cross-contact revisions, audit events and portable metadata. Operator accounts are not included and remain those of the destination browser profile. The restored audit chain is rebuilt under the destination vault key; it is not proof of the source file's history before import.

## Security and incident boundaries

- Persistent business records are encrypted at rest using AES-256-GCM. The unlocked workspace is decrypted in volatile memory.
- The browser, operating system, extensions, deployed JavaScript and anyone controlling the unlocked runtime are inside the trust boundary.
- React escapes ordinary text rendering; this is not a substitute for a future audit of every new HTML, URL, SVG or third-party rendering sink.
- Local role checks are application controls, not a server-side authorization boundary. A person controlling the source or unlocked runtime can bypass them.
- Local operator accounts do not prove legal identity. The HMAC audit chain is not an external timestamp or legal non-repudiation.
- Do not enter special-category personal data, medical records or identifiable allergy-sufferer data.
- Suspected tampering, unexplained record changes, repeated persistence failures or audit-integrity errors require suspension of operational use and preservation of the browser profile and backups.

## Release handover record

Record the following for each customer handover:

- Release archive filename and SHA-256 checksum.
- Deployment origin and hosting provider.
- Browser and OS versions tested.
- Clean-profile installation result.
- First-administrator setup result.
- Save / lock / sign-in / reload result.
- Encrypted backup export and disposable restore result.
- Storage health values and persistent-storage grant state, if available.
- Known limitations communicated to the customer.
- Customer's backup owner, backup cadence and recovery contact.

A handover is not complete if the customer has not retained both the operator credentials and backup passphrase using their own approved procedures.
