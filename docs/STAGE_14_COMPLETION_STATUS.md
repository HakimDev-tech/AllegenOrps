# Stage 14 — completion status

**Last updated:** 9 December 2026  
**Overall status:** Stage 14 remains open. Technical implementation and preparation are substantially advanced, but commercial release requires external legal/regulatory review, seller/provider approval and real operator evidence.

| Substage | Status | Evidence / remaining gate |
|---|---|---|
| 14.1 Technical release readiness | Complete locally | Initial audit: typecheck/build/audit, 113 tests, browser PWA/offline/IndexedDB validation, accessibility and responsive checks. PR #13 remains open and unmerged. |
| 14.2 Distribution | Preview complete | Static Vercel project, public preview URL, security/cache headers, install/backup/update guide. Service Worker navigation guard prevents /product pages overwriting the app shell; regression test included. 114 tests pass on the implementation commit. Production release and physical-device verification remain gated. |
| 14.3 Commercial presentation | Content prepared | Public product page and operator guide, factual positioning, screenshot checklist and 60-second video storyboard. Final recorded video and approved product screenshots remain outstanding. |
| 14.4 Offer and licensing | Proprietary direction accepted; transition prepared, not approved for sale | Owner selected proprietary model. Feature branch `feat/14-4-proprietary-licensing` contains a prospective proprietary notice that explicitly acknowledges public source availability, archived prior MIT notice, EULA review draft, preliminary dependency inventory, chain-of-title review and detailed `docs/PROVENANCE_AUDIT.md`. Owner confirmed both Git author identities belong to the same person (self-declaration). Audit result: NO-GO for paid proprietary distribution. The owner has declared that ChatGPT generated the SVG app icon at the owner's request; preserve the generation record if available and review originality/exclusivity. Full code/asset ownership, actual third-party licence texts/notices, production dependency trace, historical MIT recipients, tag enumeration and external distributions remain unresolved. Repository metadata reports zero forks and no published releases; default `main` and PR #15 base still carry MIT; PR head remains publicly accessible. Lifetime seat/site/version/update/support/refund terms are not approved. No activation or checkout. |
| 14.5 Payment and legal | Research complete; onboarding blocked | Paddle is the leading Merchant of Record candidate, subject to seller eligibility/KYC, approved domain and required legal/contact pages. Algerian seller capacity is a priority gate: civil majority is 19, with a specific authorisation route for certain emancipated minors aged 18+. Payoneer Payment Request is not suitable as consumer-download checkout; Lemon Squeezy is winding down. UK customer terms and local tax/foreign-exchange review remain outstanding. |
| 14.6 Support | Internal process prepared | Internal bug/feedback templates and severity/data-handling process added. Public customer-support contact, response policy and SLA are not configured. |
| 14.7 Market validation | Research kit prepared; validation not done | Interview/usability plan and three initial corporate bakery prospects researched. No prospect contacted, no interview/pilot completed, no purchase intent or sale recorded. |

## Non-negotiable release gates

1. Qualified England regulatory specialist reviews allergen reference data, wording and intended operator workflow.
2. Product is tested with real food-business operators under an agreed, safe pilot protocol. Synthetic test results do not establish operational suitability.
3. Seller confirms legal capacity to trade in Algeria (majority or required emancipation/court/parental authorisation), legal form, tax/accounting, foreign-currency and payment-provider eligibility.
4. Audit full repository history, contributors, PRs, copied/generated assets, fonts, icons and dependencies; establish chain of title and third-party notices. Record the owner's confirmation that both Git author identities refer to the same person; verify all original IP rights, source provenance and asset ownership independently. Preserve MIT permissions for historical copies.
5. Decide whether the repository becomes private before publishing future proprietary source. The current repository is public; a proprietary notice does not conceal source code.
6. Approve the EULA, Lifetime definition, licensed party, establishment/site count, device/user limits, updates, transfers, refunds and support.
7. Customer-facing terms, privacy notice, cancellation/refund process and support contact are reviewed and published.
8. Final marketing video/screenshots use the actual build and synthetic data.
9. Manual physical-device/browser accessibility and PWA installation checks are completed.
10. GitHub Actions CI run #338 passed on implementation commit 4ff930bedf73182ed731059513be8a6ed9ac6dae (dependency install, typecheck, 114 tests and production build). Later commits primarily update documentation/licensing notices; no new test/build run is claimed for the documentation-only audit corrections.
11. Production deployment, repository visibility change and PR merge are explicitly authorised by the owner.

## Scope protections

V1 remains a static, offline-first, single-workspace application. Do not add an API/backend, cloud synchronisation, AI inference, accounts, payment processing inside the app, PPDS label generation, stock/sales management or automatic regulatory approval as part of Stage 14.

## Current public preview

https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/

This preview is publicly accessible and intended for synthetic-data evaluation only. It is not a production release and must not be used for live business records. Do not use this public preview as a paid proprietary distribution.
