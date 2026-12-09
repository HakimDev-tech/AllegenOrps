# Stage 14 — completion status

**Last updated:** 9 December 2026  
**Overall status:** Stage 14 remains open. The product and its release package are being completed first. Marketplace/store eligibility, legal/regulatory compliance and customer terms are release gates; market validation and real-operator pilots are explicitly deferred to a later phase after this work is complete.

| Substage | Status | Evidence / remaining gate |
|---|---|---|
| 14.1 Technical release readiness | Complete locally | Initial audit: typecheck/build/audit, 113 tests, browser PWA/offline/IndexedDB validation, accessibility and responsive checks. PR #13 remains open and unmerged. |
| 14.2 Distribution | Preview complete | Static Vercel project, public preview URL, security/cache headers, install/backup/update guide. Service Worker navigation guard prevents /product pages overwriting the app shell; regression test included. 114 tests pass on the implementation commit. Production release and physical-device verification remain gated. |
| 14.3 Commercial presentation | Content prepared | Public product page and operator guide, factual positioning, screenshot checklist and 60-second video storyboard. Final recorded video and approved product screenshots remain outstanding. |
| 14.4 Offer and licensing | Proprietary direction accepted; transition prepared, not approved for sale | Owner selected proprietary model. Feature branch `feat/14-4-proprietary-licensing` contains a prospective proprietary notice that explicitly acknowledges public source availability, archived prior MIT notice, EULA review draft, preliminary dependency inventory, chain-of-title review and detailed `docs/PROVENANCE_AUDIT.md`. Owner confirmed both Git author identities belong to the same person (self-declaration). Audit result: NO-GO for paid proprietary distribution. The owner declares that project code, interface, icon and resources were created specifically for AllergenOps under the owner's architecture and direction and are project assets, subject to third-party rights and applicable law. Full code/asset ownership, actual third-party licence texts/notices, production dependency trace, historical MIT recipients, tag enumeration and external distributions remain unresolved. Repository metadata reports zero forks and no published releases; default `main` and PR #15 base still carry MIT; PR head remains publicly accessible. Lifetime seat/site/version/update/support/refund terms are not approved. No activation or checkout. |
| 14.5 Payment and legal | Marketplace/store route to be assessed | Sales are intended through established international marketplaces and software stores, not a checkout on the project website. Select platforms that accept the product category and Algerian sellers, verify onboarding/KYC, payout, tax, refund, consumer-protection and listing requirements, and adapt the EULA/customer terms to each platform. No platform approval or seller eligibility is assumed. |
| 14.6 Support | Internal process prepared | Internal bug/feedback templates and severity/data-handling process added. Public customer-support contact, response policy and SLA are not configured. |
| 14.7 Market validation | Deferred to post-completion phase | Market research, operator interviews, pilots, purchase-intent measurement and commercial validation are intentionally scheduled after product implementation, documentation and release preparation are complete. |

## Non-negotiable release gates

1. Qualified England regulatory specialist reviews allergen reference data, wording and intended operator workflow before commercial release.
2. Seller confirms legal capacity to trade in Algeria (majority or required emancipation/court/parental authorisation), legal form, tax/accounting, foreign-currency and selected marketplace/store eligibility.
4. Audit full repository history, contributors, PRs, copied/generated assets, fonts, icons and dependencies; establish chain of title and third-party notices. Record the owner's confirmation that both Git author identities refer to the same person; verify all original IP rights, source provenance and asset ownership independently. Preserve MIT permissions for historical copies.
5. Decide whether the repository becomes private before publishing future proprietary source. The current repository is public; a proprietary notice does not conceal source code.
6. Approve the EULA, Lifetime definition, licensed party, establishment/site count, device/user limits, updates, transfers, refunds and support, aligned with the selected marketplace/store's rules.
7. After the product and release package are complete, conduct a separate market-validation phase with real food-business operators. Synthetic test results do not establish operational suitability.
8. Customer-facing terms, privacy notice, cancellation/refund process and support contact are reviewed and published through the platform listing and any required public legal pages.
9. Final marketing video/screenshots use the actual build and synthetic data.
10. Manual physical-device/browser accessibility and PWA installation checks are completed.
11. GitHub Actions CI run #338 passed on implementation commit 4ff930bedf73182ed731059513be8a6ed9ac6dae (dependency install, typecheck, 114 tests and production build). Later commits primarily update documentation/licensing notices; no new test/build run is claimed for the documentation-only audit corrections.
12. Production deployment, repository visibility change and PR merge are explicitly authorised by the owner.

## Scope protections

V1 remains a static, offline-first, single-workspace application. Do not add an API/backend, cloud synchronisation, AI inference, accounts, payment processing inside the app, PPDS label generation, stock/sales management or automatic regulatory approval as part of Stage 14.

## Current public preview

https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/

This preview is publicly accessible and intended for synthetic-data evaluation only. It is not a production release and must not be used for live business records. Do not use this public preview as a paid proprietary distribution.
