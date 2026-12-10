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
- Export a JSON workspace backup regularly and store it separately under the food business's own access controls.
- A backup is plaintext and is not encrypted by AllergenOps.
- Restoring a backup replaces the current local workspace; it does not merge records.
- The live IndexedDB database is not encrypted at rest. Use a dedicated OS account, full-disk encryption and controlled browser-profile access.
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


The local audit history is not tamper-proof and does not provide non-repudiation. The current application writes the fixed local actor identifier `local-operator`; it is a traceability placeholder, not an authenticated identity. Do not represent local events as independently verified evidence.
