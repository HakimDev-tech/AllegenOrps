# AllergenOps

Offline-first allergen operations for independent food businesses. V1 reference profile: England, 14 regulated allergen categories.

> This is an operational recordkeeping aid, not a food-safety certificate, legal advice, cross-contact assessment or guarantee of allergen absence. Regulatory content requires specialist review before release.

## Status
Public technical preview: https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/ . The domain engine, local persistence, ingredient/recipe workflows, human review queue, versioned cross-contact register, validated JSON workspace backup/restore, 14-category recipe matrices, ingredient/cross-contact CSV registers, browser print-to-PDF workflow and production offline app shell are implemented. Real-browser lifecycle, offline reload and IndexedDB persistence have been verified in Chromium, Firefox and WebKit. Responsive checks and automated axe WCAG 2.1 A/AA scans pass on all primary routes and record-creation forms. Regulatory specialist review and commercial validation remain outstanding. This is not production-ready; do not enter real business data.

## Licensing status

The intended licensing model for future commercial releases is proprietary, following the owner's decision on 9 December 2026. The current feature branch carries a prospective proprietary notice in `LICENSE` and preserves the former MIT notice in `LICENSE-MIT-LEGACY.md`.

**Important:** previously distributed copies carrying the MIT licence retain the rights granted under that licence. This change is not retroactive. The repository and its source remain publicly accessible; the proprietary notice does not make the source confidential. No paid EULA has been approved; the draft in `docs/PROPRIETARY_EULA_DRAFT.md` is for legal review only. Do not accept payments, distribute a paid build or represent the product as commercially licensed until the chain-of-title, third-party licence audit, seller eligibility and final EULA are approved.

## Stack
React 19, TypeScript strict, Vite, Zod, Vitest. Domain code is independent of React and browser persistence.

## Setup
Node 20.19+ or 22.12+, pnpm 10.34.9:
```bash
corepack pnpm@10.34.9 install --frozen-lockfile
corepack pnpm@10.34.9 dev
corepack pnpm@10.34.9 run typecheck
corepack pnpm@10.34.9 test
corepack pnpm@10.34.9 run build
```

## Preview pages
- [Product presentation](https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/product/)
- [Operator guide](https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/product/guide.html)
- [Open application](https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/)

## Offline behavior
The production build generates a same-origin service worker and precaches the application shell and generated static assets. After the first successful online load and service-worker installation, subsequent navigations can load the app shell without a network connection. Workspace records remain in browser IndexedDB. The first visit still requires a network connection; browser storage eviction, private browsing restrictions and clearing site data can remove local data. CSV/JSON downloads and print-to-PDF remain browser-managed operations.

## Release history
- [Changelog](CHANGELOG.md)

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Data model](docs/DATA_MODEL.md)
- [Allergen reference](docs/ALLERGEN_REFERENCE.md)
- [Safety and validation](docs/SAFETY_AND_VALIDATION.md)
- [Cross-contact register](docs/CROSS_CONTACT.md)
- [Operational exports](docs/EXPORTS.md)
- [Development](docs/DEVELOPMENT.md)
- [Distribution and installation](docs/DISTRIBUTION.md)
- [Stage 14.1 technical release audit](docs/RELEASE_AUDIT_14_1.md)
- [Stage 14 completion status](docs/STAGE_14_COMPLETION_STATUS.md)
- [Commercial presentation assets](docs/COMMERCIAL_PRESENTATION.md)
- [Offer and licensing](docs/OFFER_AND_LICENSING.md)
- [Proprietary EULA draft — legal review only](docs/PROPRIETARY_EULA_DRAFT.md)
- [Preliminary full dependency licence inventory](docs/THIRD_PARTY_LICENSE_AUDIT.md)
- [Production runtime third-party notices](THIRD_PARTY_NOTICES.md)
- [V1 product completion and release-candidate record](docs/RELEASE_CANDIDATE.md)
- [Intellectual-property chain-of-title review](docs/CHAIN_OF_TITLE_AUDIT.md)
- [Repository provenance and third-party rights audit](docs/PROVENANCE_AUDIT.md)
- [Payment and legal review](docs/PAYMENT_AND_LEGAL.md)
- [Support operations](docs/SUPPORT_OPERATIONS.md)
- [Pilot validation plan](docs/PILOT_VALIDATION.md)
- [Initial pilot prospects](docs/PILOT_PROSPECTS.md)
- [Product scope](docs/PRODUCT_SCOPE.md)
- [Operator guide](docs/USER_GUIDE.md)
- [England regulatory review](docs/REGULATORY_REVIEW.md)

## Invariants

Unknown is never absence; MAY_CONTAIN remains distinct from CONTAINS; recipe calculations use exact revisions; approved snapshots are never silently rewritten; cross-contact remains separate; exports disclose uncertainty.
