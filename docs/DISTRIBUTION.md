# Distribution and installation — AllergenOps V1

**Release mode:** customer-controlled static hosting or local evaluation.  
**Hosted service:** none.  
**Project-managed preview / production deployment:** not part of the release package.

## 1. Delivery model

AllergenOps V1 is a static, offline-first browser application. The release archive contains a compiled application under `dist/`, including HTML, CSS, JavaScript, the web manifest, icon and service worker.

The application does not require an application server, API, database server, account system, analytics pipeline or cloud synchronisation service. It requires a secure origin for service-worker operation: HTTPS on a customer-controlled host, or localhost for local testing.

Do not treat a public source repository, an old technical preview or a development URL as an approved production distribution channel.

## 2. Deploying the static build under the operator's control

1. Extract the release archive and verify its SHA-256 sidecar before use.
2. Publish the contents of `dist/` to a static host controlled by the food business or its authorised IT provider.
3. Serve the application over HTTPS. Preserve the root service-worker scope and the supplied `vercel.json` headers if Vercel is selected; translate the equivalent cache/security behavior when using another host.
4. Do not rename or relocate `sw.js`, the web manifest or fingerprinted assets without testing the service-worker scope and cache rules.
5. When using the supplied Vercel configuration, the static response includes a restrictive Content Security Policy and baseline browser security headers. For another host, configure equivalent headers and test the exact production build; do not assume `vercel.json` applies outside Vercel.
6. Open the deployed origin while online and allow the service worker to install successfully.
7. Reopen the application once while online and verify that the workspace loads before relying on offline access.

The first visit requires a network connection. Offline app-shell support starts only after the service worker has successfully installed and cached the application shell.

### Building from source (maintainer workflow)

This procedure applies to a clone of the source repository, not the compiled customer archive. The source repository contains `package.json` and `pnpm-lock.yaml`:

```sh
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
```

The output directory is `dist/`. Do not publish a build unless the matching CI run is green and the archive checksum has been verified.

## 3. Origin-scoped local data

- Workspace records remain in IndexedDB in the browser profile on the device where they are entered.
- Different browsers, profiles, devices and deployment origins have separate workspaces.
- Moving to a different domain or origin does not migrate records.
- The host serves static assets; the application has no cloud workspace or application API.
- Business-record writes request strict IndexedDB transaction durability where supported; browsers that do not support the option fall back to standard read-write semantics. This reduces avoidable write-loss risk but is not a hardware-level guarantee.
- Browser storage is not a durable backup. Clearing site data, storage eviction, profile deletion, device loss or browser restrictions can remove records.
- New workspace exports are encrypted JSON backups (AES-256-GCM; PBKDF2-HMAC-SHA-256 passphrase derivation). Store them separately under the food business's access controls.
- The passphrase is never stored or recoverable by AllergenOps. A lost passphrase makes the backup unrecoverable; store it separately from the backup.
- Compatible historical plaintext backups remain importable and must be protected manually.
- The live IndexedDB database is not encrypted at rest by AllergenOps. Use a dedicated OS account, full-disk encryption and controlled browser-profile access.
- Restore replaces the current local workspace; it does not merge records.
- Never use a shared or public device for sensitive operational records.
- The configurable operator attribution label is self-declared and does not authenticate users or enforce access control.

## 4. Installation as a PWA

- On supported Chromium desktop browsers, use the browser's install control when offered.
- On Android, use Install app / Add to Home screen when offered.
- On iPhone or iPad, open the HTTPS site in Safari, use Share, then Add to Home Screen. Availability and behavior depend on the OS version.
- Reopen the installed app once while online and verify that the workspace opens before relying on offline access.

Installation UI and offline behavior vary by browser and operating system. The application is not certified for every browser/OS combination.

## 5. Updating

1. Publish a new static build under the same origin.
2. Open the application online and allow the browser to discover the new service worker.
3. The new worker waits while pages controlled by the old worker remain open.
4. Close every AllergenOps tab/window and reopen the application.
5. Confirm the new version loads and verify that local records remain present.

Do not change the production origin casually: browser storage is origin-scoped and a new origin starts with an empty workspace.

## 6. Browser support and validation boundary

The application shell, offline reload and IndexedDB persistence were exercised in Chromium, Firefox and WebKit during Stage 14.1. These historical checks are not certification of every browser/OS combination and do not replace post-release regression testing on the exact build and physical devices.

Before relying on a customer deployment, validate installation, offline reload, IndexedDB persistence, backup/restore, CSV output and print-to-PDF on the target browser and device.

## 7. Operator responsibility and product limitations

AllergenOps is an operational recordkeeping aid. It does not verify supplier evidence, inspect food, measure cross-contact, certify a kitchen, provide legal advice, generate compliant consumer or PPDS labels, or guarantee that food is safe.

The food business operator remains responsible for current supplier specifications, accurate ingredient and recipe information, cross-contact controls, human review and consumer communication. An UNKNOWN state is not absence; an ABSENT_VERIFIED assertion is not proof that cross-contact cannot occur.

Do not use this software as the sole basis for a food-safety decision.