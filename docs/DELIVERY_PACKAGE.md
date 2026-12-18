# AllergenOps V1 — delivery package specification

**Purpose:** define the exact files and handover steps for a marketplace-delivered V1 download.  
**Status:** delivery documentation prepared; current CI candidate artifact published. Clean-profile customer acceptance remains a separate handover check.

## Current verified CI artifact

- Repository branch: `release/final-commercial-build`
- Candidate commit: `45f73e90eab7825b3803297c4a6722b1d6f21aa9`
- Workflow: [GitHub Actions run #831](https://github.com/HakimDev-tech/AllegenOrps/actions/runs/50330609720)
- Artifact name: `allergenops-v1-candidate`
- Artifact ID: `17240039635`
- Artifact size: 194,675 bytes
- SHA-256 digest of the GitHub Actions artifact: `85a01d0fcf79d74406cb479e0fdc130b8d6e488c461eaca486cf27b7626f5842`
- Artifact expiry: 17 January 2027 (UTC)

The workflow passed build, tests, browser integration, archive-content verification, checksum generation/verification and artifact publication. The artifact digest identifies the GitHub Actions artifact download, not a separately downloaded/extracted inner tarball. After downloading, verify the archive/checksum files included in the artifact before distributing the product.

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

## Artifact integrity and customer handover

- Use the exact CI artifact and immutable candidate commit recorded above.
- Verify the downloaded GitHub artifact and the checksum supplied inside it; do not substitute a locally rebuilt archive without a new build and verification.
- Keep the candidate commit SHA, artifact ID and checksum with the delivery record.
- Run clean-profile installation and backup/restore checks in the Operations Runbook on the actual target browser/device.
- Record browser, OS, origin, archive checksum, test date and pass/fail result.
- Rebuild and retest after any change to app code, dependencies, lockfile, Vite configuration or service-worker behavior.

The customer must receive exact product version and archive checksum; installation and HTTPS-hosting instructions; supported jurisdiction and explicit limitations; first administrator setup instructions; local storage and origin-specific data explanation; encrypted backup and restore instructions; recovery limitations and support boundary; third-party notices and licence information.

The customer should complete the handover checklist and retain operator credentials and backup passphrase separately.

## Release gate

Automated CI and candidate artifact integrity checks passed on the exact commit recorded above. This does not replace clean-profile operational acceptance. Do not mark an individual customer handover complete until installation, core workflow, lock/reopen, backup and restore checks have actually passed and been recorded. Legal, provenance, dependency-licence and specialist regulatory reviews remain distinct pre-distribution matters.
