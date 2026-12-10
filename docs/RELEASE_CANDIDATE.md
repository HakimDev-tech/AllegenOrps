# AllergenOps V1 — product completion and release-candidate record

**Document status:** engineering candidate; not commercial approval  
**Product version:** V1 / 0.1.0  
**Reference jurisdiction:** England — 14 regulated allergen categories  
**Distribution model:** customer-controlled static hosting / downloadable release archive  
**Commercial state:** NOT CLEARED FOR PAID DISTRIBUTION

## 1. Frozen V1 product scope

AllergenOps V1 is an offline-first operational recordkeeping application for food businesses. It supports ingredient and supplier evidence records, explicit human verification, versioned recipes, deterministic 14-category calculations, human review, change-impact propagation, a separate cross-contact register, CSV and print-to-PDF exports, validated JSON backup/restore, local IndexedDB persistence, an installable offline shell, and workspace preferences.

V1 does not provide a compliance certificate, legal interpretation, automatic cross-contact determination, supplier-data verification, consumer or PPDS label generation, authenticated collaboration, cloud synchronisation, central backup hosting, or a guarantee that food is free from allergens.

## 2. Engineering evidence

The UI-15 code candidate `88633e5d5a6481340c6b5c619e30d89942da8e25` passed both GitHub Actions workflows:
- [PR CI #481](https://github.com/HakimDev-tech/AllegenOrps/actions/runs/48401516028)
- [Push CI #480](https://github.com/HakimDev-tech/AllegenOrps/actions/runs/48401503054)

Verified on that code candidate: frozen-lockfile dependency installation, dependency security audit with no known vulnerabilities reported, TypeScript typecheck, **116 tests across 16 files**, production build, release archive assembly/content verification and artifact upload.

CI status is commit-specific. Before distributing any archive, inspect the GitHub Actions runs attached to the exact commit being packaged and require every job to pass. Historical run numbers here are evidence for the earlier code candidate, not a substitute for checking the current branch head.

## 3. Release archive integrity

The CI workflow assembles a static distribution from `dist/` and the intended operator, product, regulatory and licence documentation. It excludes `node_modules`, environment files, secrets, local databases, test data and internal audit notes.

The archive pipeline writes a release manifest containing the product version and exact Git commit, creates the compressed archive, calculates and verifies a SHA-256 sidecar checksum, verifies required archive paths, then uploads the archive and checksum together.

Before distributing a candidate, download the artifact from the successful workflow for the exact release commit, run `sha256sum --check allergenops-v1-candidate.tar.gz.sha256`, inspect the archive contents and test the extracted build. The GitHub artifact ZIP digest is not the SHA-256 of the inner TAR.GZ; use the sidecar for the latter.

## 4. Distribution contents

The intended customer archive contains compiled files from `dist/`, `release-manifest.txt`, README/changelog/setup instructions, product scope/architecture/data-model documentation, operator and offline instructions, allergen reference/regulatory limitations, proprietary and historical MIT notices, and third-party runtime licence notices.

It must not contain this internal stabilization audit, unfinished legal drafts, private customer data, secrets or development caches. The EULA draft is deliberately excluded because it is not approved for customer acceptance.

## 5. Licensing and rights status

The repository carries a prospective proprietary notice and preserves the historical MIT notice. The proprietary notice does not revoke permissions already granted for earlier MIT-licensed copies. The repository remains publicly accessible at the time of this review; public accessibility does not grant additional permissions under the current notice, but it exposes the source and history.

The technical audit has not established complete contributor/source-history chain of title, external distribution/tag/archive history, actual licence/NOTICE texts for every build and development dependency, final asset inventory/trademark clearance, or the legal effect and scope of historical MIT distributions.

The EULA remains a review draft and must not be published or accepted by customers.

## 6. External release gates

| Gate | Current state | Required evidence |
|---|---|---|
| Repository confidentiality | **Open — repository is public** | Owner must change GitHub visibility if private distribution is intended; this cannot retract existing clones/copies |
| Historical MIT rights | Open | Rights-holder/legal review of historical copies and distributions |
| Source and asset provenance | Preliminary | Full contributor/history/asset audit and legal review |
| Third-party licences | Preliminary | Actual licence texts and final archive-level reconciliation |
| Final EULA | Draft only | Seller identity, governing law, terms and counsel approval |
| Algerian seller capacity | Unverified | Qualified local legal/administrative confirmation |
| Tax, accounting and FX | Unverified | Qualified local advice |
| Marketplace seller eligibility | Not selected | Official seller eligibility, KYC, payout and product-category acceptance |
| Refund and tax allocation | Not selected | Written platform/Merchant-of-Record terms |
| Food-regulatory review | Outstanding | Qualified England food-information/food-safety specialist review |
| Operator validation | Not performed | Documented interviews and usability pilots with target businesses |
| Post-UI-15 browser regression | Outstanding | Exact-candidate browser checks for snapshots, CSV/PDF, restore, keyboard and screen readers |
| Physical-device accessibility | Outstanding | Target-device and assistive-technology test record |
| Release archive | CI-generated | Exact-commit artifact inspection and checksum verification |

## 7. Release restrictions

Do not accept paid orders; describe the product as certified, regulator-approved or legally compliant; treat exported matrices as consumer or PPDS labels; use the application as the sole source of allergen-safety decisions; publish a final EULA while placeholders/legal approvals remain; or create a public release/tag or production deployment without explicit owner approval.

## 8. Engineering completion vs commercial launch

Engineering completion means the V1 feature scope, code validation, release archive pipeline and documentation are assembled and pass automated checks. Commercial launch additionally requires rights clearance, regulatory review, seller legal capacity, marketplace approval, final customer terms, support/refund handling, real-operator validation and exact-build manual testing.

These are separate decisions. This document does not authorise paid distribution.

**Current disposition:** V1 code candidate passes CI; final release-documentation/integrity changes require their own green CI. External legal, seller, regulatory, rights, operator and manual validation gates remain open. No merge or production deployment is authorised by this record.

## 9. Technical-hardening addendum — 10 December 2026

The consolidated hardening branch `hardening/commercial-readiness-v1` adds the following engineering changes without altering allergen calculations, domain schemas or workflow semantics:

- Browser storage diagnostics expose origin usage/quota estimates and the browser's persistent-storage grant state. A user action can request persistence; this is not a backup or protection against deliberate deletion.
- New workspace backup exports use AES-256-GCM with PBKDF2-HMAC-SHA-256 (310,000 iterations), a fresh random salt and IV. The passphrase is not stored; loss of the passphrase makes the backup unrecoverable. Compatible historical plaintext backups remain importable.
- The plaintext backup download helper was removed from the persistence API so the supported UI export path is encrypted by default.
- Operator attribution is configurable and propagated through creation, revision, review and cross-contact lifecycle events. It is a self-declared local label, not authenticated identity or access control.
- Browser navigation hit-target overlap was corrected.
- Automated coverage includes encrypted backup round-trip, wrong-passphrase rejection, malformed-envelope rejection, minimum passphrase length, fresh salt/IV uniqueness, ciphertext tamper detection, and encrypted restore/failure-safety integration.

### Verified code candidate

Code commit `34e156acac50caa49ee159497cc474be3ffc4f47` passed the PR CI workflow run [48605857495](https://github.com/HakimDev-tech/AllegenOrps/actions/runs/48605857495): dependency audit, TypeScript, unit tests, production build, Chromium browser smoke, UI screenshot capture and cleanup. The exact run did not execute release-archive assembly because it was a pull-request event. The push-triggered archive run for the same code commit remained pending at the time of this addendum.

The subsequent branch head contains documentation-only updates to the user guide, distribution instructions and regulatory capability table. Its exact-commit push workflow must complete before treating its archive as verified.

### Residual technical constraints

- The live IndexedDB database remains unencrypted at rest. Use a dedicated OS account, full-disk encryption and controlled browser-profile access.
- There is no authenticated identity, role-based access control, multi-user concurrency, cloud synchronization or hosted backup.
- The local audit history is not tamper-evident against a user who can modify browser storage.
- Persistent browser storage reduces automatic eviction risk but cannot prevent user deletion, device loss or corruption.
- Browser smoke and screenshots exercise the automated empty-workspace routes; they do not replace populated-state, keyboard, screen-reader or physical-device acceptance tests.
