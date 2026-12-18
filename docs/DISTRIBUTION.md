# Distribution and installation — V1

## Current technical preview

URL: https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/

This is a public Vercel preview for technical evaluation only. It is not the production release, regulatory approval or a commercial offer. Do not enter real customer, supplier or commercially sensitive records. The preview is generated from branch feat/14-2-distribution-readiness; it may change as that branch is updated.

## Delivery model

AllergenOps V1 is a static web application. The host serves compiled HTML, CSS, JavaScript, the manifest, icon and service worker. It does not run an application server, API, database, account system, analytics pipeline or cloud synchronisation service.

The workspace is stored in IndexedDB in the browser profile on the device where it is used. Different browsers, profiles, devices and deployment origins have separate workspaces. Opening a new preview or production origin does not move or copy records from another origin.

## Hosting configuration

The Vercel project uses a static Vite build:
- Install: pnpm install --frozen-lockfile
- Build: pnpm run build
- Output directory: dist
- Framework: Vite
- Runtime environment variables: none
- Serverless functions / API routes: none

package.json pins package-manager metadata to pnpm 10.34.9. vercel.json applies baseline browser security headers, prevents stale service-worker script caching, allows the root worker scope, avoids manifest caching and gives fingerprinted assets immutable caching.

The preview is publicly accessible without Vercel authentication so that external evaluators can open it. The application stores workspace data locally in each visitor's browser; it does not send workspace records to the host. This does not make the preview a secure place for real business data.

## First installation

1. Open the deployment URL while online.
2. Wait for the page to finish loading and for the service worker to install and activate.
3. On supported Chromium desktop browsers, use the browser's install control in the address bar or browser menu and confirm installation.
4. On Android, use the browser's Install app / Add to Home screen command when offered.
5. On iPhone or iPad, open the site in Safari, use Share, then Add to Home Screen. iOS behavior and available features depend on the OS version.
6. Reopen the installed app once while online. Confirm the workspace opens before relying on offline access.

The first visit requires a network connection. Offline app-shell support starts only after the service worker has successfully installed and cached the application shell.

## Data ownership and backup

- Workspace records remain in the local browser IndexedDB database.
- The host receives static asset requests only; the application has no application API or cloud workspace.
- Browser storage is not a durable backup. Clearing site data, storage eviction, profile deletion, device loss or browser restrictions can remove records. The application requests strict write durability where supported but cannot guarantee physical persistence.
- Export an AES-256-GCM encrypted workspace backup regularly and store it separately under the food business's own access controls.
- Backup exports are encrypted with a user-supplied passphrase using PBKDF2-HMAC-SHA-256 (310,000 iterations). The passphrase is never stored.
- Restoring a backup replaces the current local workspace; it does not merge records.
- Persistent workspace records are stored as an AES-256-GCM encrypted snapshot. Decrypted records exist only in a volatile in-memory IndexedDB instance while the vault is unlocked. Operator account verifiers and individually wrapped vault keys remain in local IndexedDB.
- Never use a shared or public device for sensitive operational records.

## Updates

1. Publish a new static build under the same origin.
2. Open the application online and allow the browser to discover the new service worker.
3. The new worker waits while pages controlled by the old worker remain open.
4. Close every AllergenOps tab/window and reopen the application.
5. Confirm the new version loads and verify that local records remain present.

Do not change the production origin casually: browser storage is origin-scoped and a new origin starts with an empty workspace.

## Browser support boundary

The application shell, offline reload and IndexedDB persistence were exercised in Chromium, Firefox and WebKit during Stage 14.1. This is not certification of every browser/OS combination. Installation UI, update timing, storage quota and offline behavior vary by browser and operating system. Physical-device testing remains a release gate.

## Operator responsibility

AllergenOps is an operational recordkeeping aid. It does not verify supplier evidence, inspect food, measure cross-contact, certify a kitchen, provide legal advice or guarantee that food is safe. The food business operator remains responsible for current and accurate allergen information and consumer communication.


Each action is attributed to an authenticated local operator account. Passwords are PBKDF2-HMAC-SHA-256 verified and each account wraps the workspace key. Review and cross-contact approval actions are role-gated. The HMAC-SHA-256 audit chain is checked on unlock and detects event modification without the vault key. These are local controls only: they do not prove legal identity, provide independent timestamping or establish non-repudiation. A person controlling the unlocked browser or application can bypass client-side controls. Losing every operator password means losing access to the encrypted workspace; retain independent backups and their passphrases.


## Local security prerequisites

- Use a current browser with Web Crypto and Web Locks support, served over HTTPS (or localhost during development). The application refuses concurrent workspace access from another tab.
- The first administrator password must be at least 14 characters. Every additional operator has an individual account and password; credentials are local to this browser profile and are not synchronized.
- Lock the workspace when leaving a shared workstation. The vault key is cleared from application memory on lock/page exit, but the operating system, browser process and extensions remain part of the trusted computing base.
- Encrypted local storage is not a substitute for device-level full-disk encryption, physical access controls or independent backups.

## Release archive and handover

The CI release artifact contains the production `dist/` output, product/operator documentation, core technical and safety documentation, licence and third-party notices, changelog, `docs/QUICK_START.md`, `docs/CUSTOMER_HANDOVER_CHECKLIST.md` and `docs/OPERATIONS_RUNBOOK.md`. CI verifies the required archive paths and publishes a SHA-256 checksum file beside the archive. Verify that checksum before extracting or handing the archive to a customer.

Start with `docs/QUICK_START.md`. Use the Operations Runbook for clean-profile installation, first-administrator setup, storage pressure response, unexpected-close recovery and encrypted backup restore. Complete the customer handover checklist for each establishment. A successful CI archive check validates packaging contents and checksum generation; it does not perform a live customer-host installation or a physical-device acceptance test.
