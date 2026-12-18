# AllergenOps V1 — product completion and release-candidate record

**Product version:** V1 / 0.1.0 (repository package metadata)  
**Reference jurisdiction:** England — 14 regulated allergen categories  
**Product scope:** frozen; see PRODUCT_SCOPE.md  
**Commercial offer:** defined in OFFER_AND_LICENSING.md  
**Current disposition:** CI-verified technical release candidate; NOT CLEARED FOR PAID OPERATIONAL DISTRIBUTION.

## 1. Frozen product definition

AllergenOps V1 is an offline-first operational recordkeeping and change-control workspace for one independent food establishment. It supports ingredient and supplier-evidence records, human review, versioned recipes, deterministic 14-category England-profile calculations, change-impact review, a separate operator-maintained cross-contact register, CSV exports, printable internal matrices, validated workspace backup/restore and a local installable web application shell.

It does not provide regulatory certification, legal interpretation, supplier authentication, PPDS/prepacked labels, consumer label generation, automatic cross-contact risk assessment, cleaning validation, cloud synchronisation, hosted backup, multi-site collaboration or a guarantee that food is free from allergens.

## 2. Exact engineering evidence

**Verified commit:** `45f73e90eab7825b3803297c4a6722b1d6f21aa9`  
**Branch:** `release/final-commercial-build`  
**Workflow run:** [GitHub Actions #831](https://github.com/HakimDev-tech/AllegenOrps/actions/runs/50330609720)  
**Run ID:** `50330609720` — completed, conclusion: success.  
**Artifact:** `allergenops-v1-candidate`  
**Artifact ID:** `17240039635`  
**Artifact size:** 194,675 bytes  
**Artifact digest:** `sha256:85a01d0fcf79d74406cb479e0fdc130b8d6e488c461eaca486cf27b7626f5842`  
**Artifact expiry:** 17 January 2027 (UTC).

The workflow passed:
1. Dependency installation.
2. Dependency security audit.
3. TypeScript typecheck.
4. Unit tests.
5. Production build.
6. Browser integration tests (Chromium runner).
7. Release-candidate archive assembly.
8. Archive-content verification.
9. SHA-256 generation and verification.
10. Artifact publication.

This supersedes earlier statements that the final candidate SHA had no fresh CI evidence. The workflow proves automated CI checks on the exact commit above. It does not prove a clean-profile customer installation, real-device behavior under storage exhaustion, specialist regulatory approval, legal clearance or a third-party security audit.

## 3. Licensing and provenance disposition

- Historical MIT permissions remain valid for copies distributed with that licence; they cannot be revoked retroactively.
- The current proprietary notice is prospective only and does not make the public repository or historical source confidential.
- The owner has recorded a self-declaration that the project-created code, interface, icon and resources were created for AllergenOps under the owner's direction.
- This declaration is not independent legal proof of complete chain of title.
- The dependency inventory remains preliminary. Actual licence/NOTICE texts and production-archive reconciliation still require completion.
- Do not claim exclusive ownership of historical MIT copies or rights beyond those actually held.

See CHAIN_OF_TITLE_AUDIT.md, PROVENANCE_AUDIT.md, THIRD_PARTY_LICENSE_AUDIT.md and THIRD_PARTY_NOTICES.md.

## 4. Regulatory disposition

The England 14-category profile has a documented desk review against published FSA guidance and legislation. That desk review is not specialist approval or legal sign-off. The product remains limited to internal operational recordkeeping. PPDS/prepacked label generation, legal exemptions, sulphite concentration estimation, consumer label validation and cross-contact risk scoring are excluded.

A qualified England food-information specialist review remains a prudent pre-operational-release gate. Product claims must remain within the documented V1 scope and must not imply regulatory approval or guaranteed compliance.

## 5. Delivery package

The customer handover specification is in DELIVERY_PACKAGE.md. The quick start and handover checklist are QUICK_START.md and CUSTOMER_HANDOVER_CHECKLIST.md. The CI artifact above is the current automated release output; download it from the workflow run before its expiry.

The application is a static web application, not a native Windows installer. The customer needs a stable HTTPS origin. First installation requires an online visit and successful service-worker installation. Browser workspace data is local to the exact origin/profile; it is not cloud-synchronised. Encrypted backups must be exported and stored separately by the customer.

The clean-profile installation, first-run workflow, offline reload and encrypted backup/restore must be recorded in the handover checklist before any customer is asked to rely on it operationally.

## 6. Remaining release/distribution gates

| Gate | State |
|---|---|
| V1 scope, exclusions and safety semantics | Documented and frozen |
| CI on exact candidate commit | **Passed — workflow #831** |
| Production build and browser integration tests | **Passed in CI** |
| Candidate archive content and checksum | **Passed in CI; artifact published** |
| Customer delivery instructions and handover forms | Prepared |
| Clean-profile install and first-run acceptance on target browser/device | Not yet evidenced |
| Real browser storage-quota exhaustion and recovery exercise | Not yet evidenced |
| Complete production dependency licence/NOTICE reconciliation | Outstanding |
| Complete source history, contributors and asset provenance review | Owner declaration recorded; independent review outstanding |
| Specialist England food-information review | Outstanding |
| Final EULA and customer legal terms | Draft only; not approved |

Seller-country eligibility, seller legal capacity, payout, tax, accounting and foreign-currency arrangements are outside this product-engineering closure record and are not reopened here.

## 7. Chapter 2 disposition

Chapter 2 is closed as **technical release-candidate preparation and automated verification**. It is not a claim that every external assurance gate has been completed. The remaining items above are explicitly assigned to operational handover, specialist review and legal/distribution readiness; they must not be misrepresented as failed CI or used to erase the engineering work already completed.

**Paid operational distribution is not approved by this record.** Any listing or evaluation must accurately disclose the product's limits and must not invite a food business to treat the tool as certification or a substitute for its own allergen controls.
