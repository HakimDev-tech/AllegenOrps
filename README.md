# AllergenOps

Offline-first allergen operations for independent food businesses. V1 reference profile: England, 14 regulated allergen categories.

> AllergenOps is an operational recordkeeping and change-control aid. It is not a food-safety certificate, legal advice, supplier-verification service, consumer-label generator or guarantee of allergen absence.

## Status

**Technical preview / release candidate — not cleared for paid distribution.** The V1 feature scope is frozen and documented. The application includes ingredient/evidence records, human review, versioned recipes, deterministic allergen matrices, a separate cross-contact register, operational exports, encrypted local workspace persistence, encrypted backup/restore and an installable offline app shell.

The current branch has not yet received fresh CI verification on its final candidate SHA or clean-profile customer acceptance. Specialist regulatory review, full rights/dependency reconciliation and final legal terms remain outstanding. Do not use the public preview for live business records.

## Product boundaries

- England 14-category reference profile only.
- Internal operational records only; no PPDS/prepacked or consumer labels.
- No certification, legal interpretation, supplier authentication or guarantee of safety.
- No automatic cross-contact risk assessment or cleaning validation.
- No cloud synchronisation or hosted backup.
- Supplier evidence, recipe accuracy, controls and consumer communication remain the food business's responsibility.

See [frozen V1 scope](docs/PRODUCT_SCOPE.md) and [safety boundaries](docs/SAFETY_AND_VALIDATION.md).

## Licensing and offer

The intended future distribution model is proprietary and marketplace-first. The V1 offer specification is recorded in [OFFER_AND_LICENSING.md](docs/OFFER_AND_LICENSING.md); it is not an approved EULA or permission to sell.

Historical copies distributed under MIT retain the rights granted under that licence. The prospective proprietary notice does not revoke those rights or make public source confidential. See [provenance audit](docs/PROVENANCE_AUDIT.md), [chain-of-title review](docs/CHAIN_OF_TITLE_AUDIT.md) and [EULA review draft](docs/PROPRIETARY_EULA_DRAFT.md).

## Stack

React 19, TypeScript strict, Vite, Zod and Vitest. Domain code is independent of React and browser persistence.

## Development setup

Node 20.19+ or 22.12+, pnpm 10.34.9:

```bash
corepack pnpm@10.34.9 install --frozen-lockfile
corepack pnpm@10.34.9 dev
corepack pnpm@10.34.9 run typecheck
corepack pnpm@10.34.9 test
corepack pnpm@10.34.9 run build
```

## Evaluation preview

- [Product presentation](https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/product/)
- [Operator guide](https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/product/guide.html)
- [Open application](https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/)

The preview is for technical evaluation with synthetic data only. It may change and is not a commercial production service.

## Offline and data behavior

The first visit requires a network connection and successful service-worker installation. After that, the static app shell can load offline from the same origin. Workspace records are stored locally in the browser profile and deployment origin; they are not synchronised between devices or origins. Browser storage is not a backup. Export encrypted backups regularly and store the file separately from its passphrase.

## Customer delivery preparation

- [Delivery package specification](docs/DELIVERY_PACKAGE.md)
- [Customer quick start](docs/QUICK_START.md)
- [Customer handover checklist](docs/CUSTOMER_HANDOVER_CHECKLIST.md)
- [Operations and recovery runbook](docs/OPERATIONS_RUNBOOK.md)

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Data model](docs/DATA_MODEL.md)
- [England allergen reference](docs/ALLERGEN_REFERENCE.md)
- [Product scope](docs/PRODUCT_SCOPE.md)
- [Safety and validation](docs/SAFETY_AND_VALIDATION.md)
- [Regulatory desk review](docs/REGULATORY_REVIEW.md)
- [Operator guide](docs/USER_GUIDE.md)
- [Distribution and installation](docs/DISTRIBUTION.md)
- [Offer and licensing](docs/OFFER_AND_LICENSING.md)
- [EULA draft — legal review only](docs/PROPRIETARY_EULA_DRAFT.md)
- [Release-candidate record](docs/RELEASE_CANDIDATE.md)
- [Delivery package](docs/DELIVERY_PACKAGE.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [Full dependency inventory — preliminary](docs/THIRD_PARTY_LICENSE_AUDIT.md)
- [Provenance audit](docs/PROVENANCE_AUDIT.md)
- [Chain-of-title review](docs/CHAIN_OF_TITLE_AUDIT.md)
- [Changelog](CHANGELOG.md)

## Core invariants

UNKNOWN is never absence; MAY_CONTAIN remains distinct from CONTAINS; recipe calculations use exact revisions; approved snapshots are never silently rewritten; cross-contact remains separate; exports disclose uncertainty.
