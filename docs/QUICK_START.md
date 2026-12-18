# AllergenOps V1 — quick start

## Before installation
- Confirm that your business operates in England and understands the V1 limitations.
- Arrange a stable HTTPS origin for the static application. AllergenOps is not a Windows executable and the download archive does not include hosting.
- Use a supported, up-to-date browser.
- Prepare a password manager and a separate location for encrypted backups.

## Install
1. Download the release archive and its SHA-256 checksum.
2. Verify the checksum before extracting the archive.
3. Extract the archive.
4. Publish the contents of dist/ to your stable HTTPS origin using a static hosting provider.
5. Open that origin while online.
6. Wait for the application to load and the service worker to install.
7. Reopen the same origin once while online to confirm that the app shell is available.
8. Use the browser's install command if you want an app-like desktop or mobile shortcut.

Do not open index.html directly from the file system. Service workers and required browser APIs need HTTPS or localhost.

## Create the workspace
1. Open AllergenOps at the chosen origin.
2. Create the first administrator account with a unique password of at least 14 characters.
3. Store the password in your own password manager. There is no password reset service.
4. Create a test ingredient and enter supplier and evidence details.
5. Review the 14 allergen categories against the current supplier specification and product label.
6. Submit the ingredient for human review.
7. Create a recipe using exact ingredient revisions and inspect its calculated matrix.
8. Review the recipe before approving it for internal workflow use.

Use synthetic or non-operational data during initial familiarisation.

## Offline use
The first visit requires an internet connection. After the service worker has installed successfully, the application shell can load offline from the same origin. Keep using the same origin and browser profile: browser data is isolated by origin and profile.

Offline shell availability is not cloud sync. Another device, browser profile or deployment origin starts with a separate workspace.

## Protect your data
- Export an encrypted backup regularly.
- Keep the backup file separate from its passphrase.
- Store at least one backup away from the device.
- Test restore in a disposable workspace, because restore replaces the destination workspace.
- Never clear browser site data or uninstall the browser before confirming that a current backup exists.

## Important limitations
AllergenOps is a recordkeeping aid, not a food-safety certificate, legal advice, compliance guarantee, supplier verification service or guarantee of allergen absence. It does not generate PPDS/prepacked labels or assess cross-contact risk. The food business remains responsible for supplier checks, recipe accuracy, controls, staff training and consumer communication. V1 uses the England 14-category reference profile only.
