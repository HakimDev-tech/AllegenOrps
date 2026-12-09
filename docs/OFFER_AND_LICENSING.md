# Offer and licensing decision — V1

## Current public offer

**Free technical preview:** available for evaluation with synthetic data only. No operational suitability, support SLA, regulatory approval or commercial warranty is promised.

**Paid Lifetime offer:** not published and not purchasable yet. No price, site count, device allowance, update entitlement, support period or refund policy has been approved. Do not publish a checkout or accept payment until these terms are fixed.

## Critical licensing conflict

The repository currently contains an MIT licence. MIT grants recipients broad rights to use, copy, modify, distribute, sublicense and sell the software, subject to its notice and warranty terms. A paid key cannot impose exclusive use restrictions on code that has already been distributed under MIT.

Two coherent paths exist:

1. **Keep MIT:** retain free/open-source rights. Monetise optional onboarding, training, support or implementation services, not exclusive access to the code.
2. **Proprietary distribution:** replace the MIT licence before the first source-code distribution, define a separate EULA and obtain legal review. Existing recipients of an MIT-licensed release retain the rights granted to them.

Recommendation: if the intended product is a closed-source paid Lifetime application, settle the proprietary route before the first customer distribution. Do not silently remove or replace LICENSE as part of this technical stage; that is a material legal/business decision.

## Proposed offer structure — not yet approved

- **Evaluation:** free, time-unlimited technical preview using synthetic data only.
- **Lifetime:** one-time licence for a precisely defined legal entity / establishment and a defined major version. Whether updates, multiple devices, transfers and support are included must be stated explicitly before sale.
- **No subscription in V1:** no recurring billing or cloud account is part of the current product scope.

The word “Lifetime” must mean a defined entitlement, not an undefined promise of perpetual updates or support.

## Activation and verification architecture

No online activation server, account system, telemetry, device fingerprinting or cloud dependency should be added to V1.

If a proprietary offline licence is approved, the technically compatible option is a signed licence file:
- seller issues a licence payload after payment and manual order verification;
- the application verifies the digital signature locally with an embedded public key;
- the payload identifies the entitlement and version range;
- no private signing key is ever shipped in the application;
- no personal or device identifiers are required.

This is deterrence against casual misuse, not strong DRM: a user who can modify client-side code can bypass client-side checks. Do not market it as tamper-proof. Do not implement this until the licence model, scope and key-management process are approved.

## Decisions required before paid launch

- MIT/open-source versus proprietary EULA.
- Definition of Lifetime: licence holder, establishment count, devices, major-version coverage and update entitlement.
- Transfer, refund, lost-device and business-closure rules.
- Whether support is included and for how long.
- Legal seller identity and governing law.
- Payment provider approval and customer receipt/confirmation process.

Until these decisions are resolved, the preview remains free and no activation UI or payment flow is enabled.
