# Stage 14 — completion status

**Last updated:** 9 December 2026  
**Overall status:** implementation and preparation substantially advanced; Stage 14 is not fully closed because several gates require external decisions, specialist review, provider approval and real customer evidence.

| Substage | Status | Evidence / remaining gate |
|---|---|---|
| 14.1 Technical release readiness | Complete locally | 113 tests at initial closure, typecheck/build/audit, browser PWA/offline/IndexedDB validation, accessibility and responsive checks. PR #13 remains open and unmerged. |
| 14.2 Distribution | Preview complete | Static Vercel project, public preview URL, security/cache headers, install/backup/update guide. Added a Service Worker navigation guard so /product pages cannot overwrite the cached app shell; regression test included. 114 tests now pass. Production release and physical-device verification remain gated. |
| 14.3 Commercial presentation | Content prepared | Public product page and operator guide, factual positioning, screenshot checklist and 60-second video script. Final recorded/rendered video and approved product screenshots remain outstanding. |
| 14.4 Offer and licensing | Decision blocked | Free synthetic-data preview defined. Lifetime terms proposed but not approved. Current MIT licence conflicts with exclusive paid licensing; choose MIT/service model or proprietary EULA before sale. No activation or checkout implemented. |
| 14.5 Payment and legal | Research complete; onboarding blocked | Paddle is the leading Merchant of Record candidate, subject to seller eligibility/KYC and payout confirmation. Algerian seller capacity is a priority gate: civil majority is 19, with a specific authorisation route for certain emancipated minors aged 18+. Payoneer Payment Request is limited to eligible business transactions; Lemon Squeezy is winding down. UK customer terms and local tax/foreign-exchange review remain outstanding. |
| 14.6 Support | Internal process prepared | Internal bug/feedback templates and severity/data-handling process added. Public customer-support contact, response policy and SLA are not configured. |
| 14.7 Market validation | Research kit prepared; validation not done | Interview/usability plan and three initial corporate bakery prospects researched. No prospect contacted, no interview/pilot completed, no purchase intent or sale recorded. |

## Non-negotiable release gates

1. Qualified England regulatory specialist reviews allergen reference data, wording and intended operator workflow.
2. Product is tested with real food-business operators under an agreed, safe pilot protocol. Synthetic test results do not establish operational suitability.
3. Seller confirms legal capacity to trade in Algeria (majority or required emancipation/court/parental authorisation), legal form, tax/accounting, foreign-currency and payment-provider eligibility.
4. Licensing route and Lifetime entitlements are approved; the MIT/proprietary conflict is resolved.
5. Customer-facing terms, privacy notice, cancellation/refund process and support contact are reviewed and published.
6. Final marketing video/screenshots use the actual build and synthetic data.
7. Manual physical-device/browser accessibility and PWA installation checks are completed.
8. GitHub Actions CI run #338 passed on implementation commit 4ff930bedf73182ed731059513be8a6ed9ac6dae (dependency install, typecheck, 114 tests and production build). The CI workflow now includes the stacked PR base branch.
9. Production deployment and PR merge are explicitly authorised by the owner.

## Scope protections

V1 remains a static, offline-first, single-workspace application. Do not add an API/backend, cloud synchronisation, AI inference, accounts, payment processing inside the app, PPDS label generation, stock/sales management or automatic regulatory approval as part of Stage 14.

## Current public preview

https://allergenops-git-feat-14-954663-abdelhakimkoumad-5510s-projects.vercel.app/

This preview is publicly accessible and intended for synthetic-data evaluation only. It is not a production release and must not be used for live business records.
