# Offer and licensing decision — V1

**Owner decision (9 December 2026):** Option 2 selected — AllergenOps is intended to become proprietary commercial software with a future Lifetime offer.

## Current offer status

**Free technical preview:** available for evaluation with synthetic data only. No operational suitability, support SLA, regulatory approval or commercial warranty is promised.

**Paid Lifetime offer:** intended for distribution through selected international marketplaces and software stores. It is not yet published or purchasable. No price, site count, device allowance, update entitlement, support period or refund policy has been approved. No checkout will be built into the project website or application for V1.

## Licensing transition

The repository's former MIT notice granted broad rights to copies distributed with that licence, including use, modification, redistribution, sublicensing and sale. Those permissions cannot be revoked retroactively.

The current branch now contains:
- `LICENSE`: a prospective proprietary notice for versions first distributed under that notice;
- `LICENSE-MIT-LEGACY.md`: an archival copy of the exact previous MIT notice and an explanation of its historical scope.

The change does not cancel MIT rights attached to previously distributed copies or immutable historical commits. A public repository also means historical source remains accessible. This transition does not make already-published MIT code exclusive.

The owner declares the project-created code, interface, icon and resources as AllergenOps assets, created under the owner's architecture and direction. Complete the technical history and third-party audit, preserve all third-party licence obligations, and confirm the marketplace's required evidence of ownership and distribution rights. The copyright line alone is not proof of complete chain of title.

## Proprietary distribution requirements

- Keep application source code closed for future proprietary releases; do not publish future proprietary source archives.
- Distribute only the compiled application and required third-party notices, unless a deliberate source-licence grant is made.
- Provide an end-user licence agreement (EULA) before purchase and installation.
- Clearly separate AllergenOps-owned code from third-party open-source components.
- Do not claim that the proprietary notice overrides third-party licences.
- Preserve the rights of recipients of historical MIT-licensed versions.

The repository itself is currently publicly accessible. A proprietary licence notice does not hide source code. Repository visibility must be reviewed before proprietary source is pushed to a public default branch. This work is on a feature branch and is not merged.

## Proposed offer structure — decision draft, not approved terms

- **Evaluation:** free, time-unlimited technical preview using synthetic data only.
- **Lifetime:** recommended meaning is a perpetual, non-exclusive licence to use the purchased major version for the lifetime of the licensed legal entity / establishment, not lifetime access to every future product version.
- **Updates:** recommended baseline is maintenance updates within the purchased major version; future major versions require a separate upgrade entitlement unless explicitly included.
- **Support:** not included by default; any support period and channel must be separately stated.
- **Devices / seats / establishments:** not yet decided. These must be defined in the EULA before checkout.
- **Transfer, refund, lost-device and business-closure rules:** not yet decided.
- **No subscription in V1:** no recurring billing or cloud account is part of the current product scope.

The Lifetime wording must be visible before payment and reflected consistently in checkout, receipt, licence artefact and EULA. Do not use vague wording such as “lifetime updates” unless that is genuinely the intended obligation.

## Marketplace-first distribution architecture

V1 sales are intended to occur through established international marketplaces or software stores, not through a checkout on the AllergenOps website. The chosen platform must explicitly support the product category, the seller's country and legal status, the intended downloadable/offline software format, the payout route and the planned licence model. Do not assume that a platform's buyer checkout or tax handling automatically resolves the seller's Algerian legal, tax, accounting or foreign-exchange obligations.

For each candidate platform, document: seller eligibility and KYC; supported countries and payout methods; fees and payout thresholds; who is the contractual seller/Merchant of Record; VAT/sales-tax collection and remittance; refund/chargeback handling; customer data access; licence-key or file delivery support; prohibited product categories; listing review and update rules; and whether lifetime/perpetual licences are permitted. Use platform-native checkout and order delivery where available. No website checkout, payment SDK or payment backend is planned for V1.

## Activation and verification architecture

No online activation server, account system, telemetry, device fingerprinting or cloud dependency should be added to V1.

If an offline licence is approved, the technically compatible option is a signed licence file:
- seller issues a licence payload after payment and manual order verification;
- the application verifies the digital signature locally with an embedded public key;
- the payload identifies the entitlement, licence holder and permitted version range;
- no private signing key is ever shipped in the application;
- no personal or device identifiers are required unless a separately reviewed business requirement justifies them.

This is deterrence against casual misuse, not strong DRM: a user who can modify client-side code can bypass client-side checks. Do not market it as tamper-proof. Do not implement it until the EULA, entitlement model and key-management process are approved.

## Decisions still required before paid launch

1. Exact licensed party: individual, legal entity or establishment.
2. Establishment/site count and device/user allowance.
3. Lifetime definition and supported major-version range.
4. Updates and upgrade entitlement.
5. Transfer, refund, lost-device and business-closure rules.
6. Support channel, period and response target.
7. Governing law, seller identity and jurisdiction-specific consumer terms.
8. Repository visibility and source-distribution policy.
9. Chain-of-title and third-party licence audit.
10. Marketplace/store selection, seller approval, payout eligibility and platform-specific customer receipt/confirmation process.

Until these are resolved, the preview remains free, no activation UI or payment flow is enabled, and this branch must not be treated as a production release. Market validation and operator pilots are planned as a separate phase after the product and release package are complete.
