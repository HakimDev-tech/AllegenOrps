# AllergenOps V1 — delivery package specification

**Purpose:** define the exact files and handover steps for a marketplace-delivered V1 download.
**Status:** prepared; final archive and clean-install acceptance still require execution against the tagged release.

## Customer download contents
1. dist/ — production static application build.
2. README.md — product overview and technical prerequisites.
3. docs/PRODUCT_SCOPE.md — supported scope and exclusions.
4. docs/USER_GUIDE.md — operator workflow.
5. docs/DISTRIBUTION.md — installation, offline behavior and data-storage explanation.
6. docs/OPERATIONS_RUNBOOK.md — backup, recovery and incident procedures.
7. docs/ARCHITECTURE.md and docs/DATA_MODEL.md — technical reference.
8. docs/ALLERGEN_REFERENCE.md — England profile reference.
9. docs/SAFETY_AND_VALIDATION.md and docs/REGULATORY_REVIEW.md — safety boundaries and regulatory limitations.
10. LICENSE, LICENSE-MIT-LEGACY.md and THIRD_PARTY_NOTICES.md — rights and attribution notices.
11. CHANGELOG.md — exact version history.
12. docs/QUICK_START.md — concise first-install and first-workspace procedure.
13. docs/CUSTOMER_HANDOVER_CHECKLIST.md — acceptance and backup handover record.

Do not include source maps, test fixtures, development dependencies, repository secrets, local environment files, test databases, real customer/supplier data, or internal-only legal review notes.

## Delivery model
AllergenOps is a static web application/PWA. The customer must serve dist/ from a stable HTTPS origin. The first visit and service-worker installation require internet access. The app shell can subsequently load offline; this does not provide cloud sync or off-device backup.

A marketplace file download alone does not host the application. The product page and checkout must disclose that the customer needs a static HTTPS host/origin. Do not claim “install and use offline immediately” or imply that the archive is a native Windows installer.

## Release artifact integrity
- Build from an immutable release tag and record the exact commit SHA.
- Generate the selected archive format from the CI artifact.
- Generate a SHA-256 checksum alongside the archive.
- Verify the checksum after download.
- Run clean-profile installation and backup/restore checks in the Operations Runbook.
- Record browser, OS, origin, archive checksum, test date and pass/fail result.
- Rebuild and retest after any change to app code, dependencies, lockfile, Vite configuration or service-worker behavior.

## Customer handover
The customer must receive exact product version and archive checksum; installation and HTTPS-hosting instructions; supported jurisdiction and explicit limitations; first administrator setup instructions; local storage and origin-specific data explanation; encrypted backup and restore instructions; recovery limitations and support boundary; third-party notices and licence information.

The customer should complete the handover checklist and retain operator credentials and backup passphrase separately.

## Release gate
The package is ready for handover only after CI is green on the exact release commit, archive contents and checksum are verified, and a clean browser profile passes installation, core workflow, lock/reopen, backup and restore checks. A package specification is not evidence that those tests have already been run.
