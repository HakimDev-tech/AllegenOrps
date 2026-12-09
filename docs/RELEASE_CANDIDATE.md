# AllergenOps V1 — Product completion and release-candidate record

**Document status:** product-scope closure record  
**Product version:** V1 / 0.1.0 (repository package metadata)  
**Reference jurisdiction:** England — 14 regulated allergen categories  
**Distribution intent:** international software marketplaces and stores  
**Commercial state:** NOT CLEARED FOR PAID DISTRIBUTION

## 1. Product definition — frozen V1 scope

AllergenOps V1 is an offline-first operational recordkeeping application for independent food businesses. It supports:

- ingredient records and supplier evidence capture;
- explicit human verification of ingredient information;
- recipe composition and deterministic calculation against the England 14-category reference profile;
- review submission and approval states;
- versioned recipe revisions and change-impact propagation;
- a separate cross-contact register with explicit review and activation;
- ingredient, recipe-matrix and cross-contact CSV exports;
- printable recipe/allergen matrices and browser print-to-PDF;
- validated JSON workspace backup and restore;
- local-first persistence through browser IndexedDB;
- a same-origin installable/offline application shell.

V1 does not provide a compliance certificate, legal interpretation, automatic cross-contact determination, supplier-data verification, consumer label generation, PPDS label generation, authenticated multi-user collaboration, cloud synchronisation, central backup hosting, or a guarantee that food is free from allergens.

## 2. Product engineering closure criteria

The V1 engineering scope is considered implemented in the repository when all of the following remain true on the release candidate commit:

- [x] Domain rules are independent of React.
- [x] The allergen reference is explicit and versioned in project documentation.
- [x] Unknown information is not interpreted as absence.
- [x] Recipe calculations are revision-aware and deterministic.
- [x] Approval requires explicit human review.
- [x] Cross-contact is modelled separately from recipe composition.
- [x] Backup import is schema-validated and non-destructive on invalid input.
- [x] Offline app-shell update lifecycle has regression coverage.
- [x] Operator and technical documentation exist.
- [x] Product presentation and operator guide pages exist.
- [x] Historical MIT permissions and prospective proprietary licensing are documented.
- [x] Third-party runtime notices are recorded in `THIRD_PARTY_NOTICES.md` (repository root).

The checks above describe implementation and repository evidence. They do not assert that every external release gate below has been satisfied.

## 3. Technical verification record

Previously recorded technical evidence on earlier implementation commits:

- frozen-lockfile install passed;
- TypeScript typecheck passed;
- 114 tests across 16 files passed;
- production build passed;
- package audit reported no known vulnerabilities;
- Git diff whitespace check passed;
- browser verification covered Chromium, Firefox and WebKit;
- offline reload, service-worker update/rollback, IndexedDB persistence, exports and backup/restore were exercised;
- automated axe WCAG 2.1 A/AA scans reported no detected violations on tested primary routes and forms.

**Fresh verification requirement:** these results predate the latest licensing and release-documentation commits. The CI workflow has been broadened to run on pull requests targeting any base branch. A successful CI run on the final release-candidate SHA is required before declaring the candidate technically verified. No fresh result is claimed by this document.

## 4. Release package contents

The intended marketplace source package must contain:

1. Production application build from the exact release tag.
2. README and setup / installation instructions.
3. Operator guide and architecture documentation.
4. Product scope and known limitations.
5. `LICENSE` and `LICENSE-MIT-LEGACY.md` with historical rights preserved.
6. `THIRD_PARTY_NOTICES.md` (repository root) with production runtime licence texts.
7. An approved customer EULA and privacy/refund information, only after legal review.
8. Version number, release date, changelog and support contact.
9. Reproducible build instructions and checksums for the distributed archive.

Do not bundle source files, secrets, local environment files, test databases, private customer data, developer caches, or unneeded development dependencies in a customer download.

## 5. Lifetime offer — commercial definition proposal

The term **Lifetime** must not mean lifetime updates or unlimited future product versions.

Recommended V1 entitlement definition for final commercial/legal approval:

- perpetual right to use the purchased V1 major version;
- maintenance and security updates for V1 while the publisher makes them available;
- no automatic right to future major versions, hosted services, cloud synchronisation, integrations or paid support;
- one purchasing legal entity and one declared business establishment;
- the licence may be installed on devices controlled by that same establishment, provided the product's local-data and backup limitations are disclosed;
- no resale, sublicensing, redistribution or use by unrelated businesses;
- transfer, ownership changes, support, refunds, statutory rights and termination must be expressly defined in the approved EULA and marketplace listing.

This is a commercial specification proposal, not a customer contract. It must be reconciled with the app's local-only architecture and the platform's licence/key delivery capabilities. Do not market or sell the offer until the final terms and fulfilment mechanism are approved.

## 6. Release gates outside product engineering

These are genuine external dependencies, not additional feature-development stages:

| Gate | Owner / dependency | State |
|---|---|---|
| Historical MIT rights and prior distributions | Rights-holder / legal review | Open; historical permissions preserved |
| Full source history, contributors and asset provenance | Repository owner / legal review | Owner declaration recorded; independent chain-of-title review outstanding |
| Runtime third-party notices | Project repository | Prepared in this branch; reconcile against final archive |
| Full development dependency licence audit | Project repository / legal review | Preliminary metadata inventory exists; archive-level validation outstanding |
| Final Lifetime EULA | Qualified counsel + owner | Draft only; not approved |
| Seller legal capacity in Algeria | Owner + Algerian legal authority/counsel | Unverified; do not accept commercial orders before confirmation |
| Tax, accounting and foreign-currency handling | Owner + qualified local adviser | Unverified |
| Marketplace seller eligibility and product-category acceptance | Selected platform | Not selected or approved |
| Platform payout, refund, tax and Merchant-of-Record allocation | Selected platform | Not verified |
| Privacy, customer support and durable order/licence records | Owner + platform | Final customer-facing documents not approved |
| Food-regulatory specialist review | Qualified food-law specialist | Outstanding |
| Real supplier/operator validation | Post-completion validation phase | Deliberately deferred |
| Physical-device/manual accessibility pass | Release operator | Outstanding |
| Final archive scan and checksum | Release operator | Must run on tagged build |

## 7. Product completion vs commercial launch

**Product completion** means the V1 feature scope, documentation, release candidate, build evidence and source notices are assembled and verified.

**Commercial launch** additionally requires legal capacity, rights clearance, regulatory review, a platform-approved seller account, final customer terms, support and refund handling, and a verified release archive.

These are separate decisions. The completion of the product does not imply permission to sell it.

## 8. Final acceptance record

A release candidate may be marked **ENGINEERING COMPLETE** only when:

- CI is green on the exact candidate commit;
- the production build is generated from that commit;
- the archive contains only intended distributable files;
- runtime notices match the built dependency closure;
- installation, offline startup, backup/restore and the core ingredient-to-recipe workflow are rechecked against that build;
- the known limitations in this document are visible to the customer.

Until that evidence is recorded, the product is a documented release candidate, not a verified final build.

**Current disposition:** V1 feature scope, CI verification and release-candidate archive are complete for the recorded candidate commit. External legal, seller, regulatory and rights-clearance gates remain. No paid distribution is authorised by this record.
