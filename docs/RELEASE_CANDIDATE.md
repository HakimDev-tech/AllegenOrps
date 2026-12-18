# AllergenOps V1 — product completion and release-candidate record

**Product version:** V1 / 0.1.0 (repository package metadata)
**Reference jurisdiction:** England — 14 regulated allergen categories
**Product scope:** frozen; see PRODUCT_SCOPE.md
**Commercial offer:** defined in OFFER_AND_LICENSING.md
**Current disposition:** technical preview / documented release candidate; NOT CLEARED FOR PAID DISTRIBUTION.

## 1. Frozen product definition

AllergenOps V1 is an offline-first operational recordkeeping and change-control workspace for one independent food establishment. It supports ingredient and supplier-evidence records, human review, versioned recipes, deterministic 14-category England-profile calculations, change-impact review, a separate operator-maintained cross-contact register, CSV exports, printable internal matrices, validated workspace backup/restore and a local installable web application shell.

It does not provide regulatory certification, legal interpretation, supplier authentication, PPDS/prepacked labels, consumer label generation, automatic cross-contact risk assessment, cleaning validation, cloud synchronisation, hosted backup, multi-site collaboration or a guarantee that food is free from allergens.

## 2. Engineering evidence

Earlier recorded technical evidence on prior implementation commits includes frozen-lockfile installation, TypeScript typecheck, Vitest, production build, package audit and browser checks. The historical record reports 114 tests across 16 files and browser verification in Chromium, Firefox and WebKit.

These results are historical evidence, not a fresh verification of the current branch head. The final release candidate must pass the current CI workflow on its exact commit. No fresh CI success, archive integrity check or clean-profile acceptance is claimed by this document.

## 3. Licensing and provenance disposition

- Historical MIT permissions remain valid for copies distributed with that licence; they cannot be revoked retroactively.
- The current proprietary notice is prospective only and does not make the public repository or historical source confidential.
- The owner has recorded a self-declaration that the project-created code, interface, icon and resources were created for AllergenOps under the owner's direction.
- This declaration is not independent legal proof of complete chain of title.
- Runtime third-party notices exist, but the full development dependency inventory and complete production-archive reconciliation remain outstanding.
- Do not claim exclusive ownership of historical MIT copies or rights beyond those actually held.

See CHAIN_OF_TITLE_AUDIT.md, PROVENANCE_AUDIT.md, THIRD_PARTY_LICENSE_AUDIT.md and THIRD_PARTY_NOTICES.md.

## 4. Regulatory disposition

The England 14-category profile has a documented desk review against published FSA guidance and legislation. That desk review is not specialist approval or legal sign-off. The product remains limited to internal operational recordkeeping. PPDS/prepacked label generation, legal exemptions, sulphite concentration estimation, consumer label validation and cross-contact risk scoring are excluded.

A qualified England food-information specialist must review the intended workflows and customer-facing claims before operational commercial release.

## 5. Delivery package

The customer handover specification is in DELIVERY_PACKAGE.md. The prepared quick start and handover checklist are QUICK_START.md and CUSTOMER_HANDOVER_CHECKLIST.md. The CI archive must include these documents and the relevant product/safety/licence notices.

The application is a static web application, not a native Windows installer. The customer needs a stable HTTPS origin. First installation requires an online visit and successful service-worker installation. Browser workspace data is local to the exact origin/profile; it is not cloud-synchronised. Encrypted backups must be exported and stored separately by the customer.

## 6. External release gates

| Gate | Current state |
|---|---|
| V1 product scope and exclusions | Frozen in PRODUCT_SCOPE.md |
| Safety/data semantics | Consolidated in SAFETY_AND_VALIDATION.md |
| V1 commercial offer specification | Defined in OFFER_AND_LICENSING.md; not a legal contract |
| Historical MIT rights and source exposure | Preserved and documented; legal review outstanding |
| Complete source history, contributors and asset provenance | Owner declaration recorded; independent review outstanding |
| Full dependency licence audit and final archive reconciliation | Outstanding |
| Final EULA and customer legal terms | Draft only; not approved |
| Food-regulatory specialist review | Outstanding |
| Final CI on exact release SHA | Outstanding |
| Clean-profile installation and physical-device acceptance | Outstanding |
| Final archive and SHA-256 verification | Outstanding |

Seller-country eligibility, seller legal capacity, payout, tax, accounting and foreign-currency arrangements are intentionally outside this product-engineering closure record.

## 7. Final acceptance rule

The release may be marked ENGINEERING VERIFIED only when:
- CI is green on the exact immutable release commit;
- the production build and archive are generated from that commit;
- archive contents and third-party notices are reconciled;
- archive checksum is verified;
- clean-profile installation, first-run setup, core ingredient-to-recipe workflow, lock/reopen, offline app-shell reload and encrypted backup/restore pass;
- the known limitations are visible to the customer.

**Current disposition:** product scope and V1 offer specification are documented; customer delivery materials are prepared. The current branch is not yet a verified final build and is not cleared for paid distribution.
