# Payment and legal distribution review — V1

**Review date:** 9 December 2026  
**Status:** research and decision brief only; no seller account, checkout or legal terms have been activated. The current sales-channel decision is marketplace/store-first; no independent website checkout is planned.

## 1. International marketplace and software-store strategy

The intended sales channel is an established international marketplace or software store that supports downloadable software and accepts sellers resident in Algeria. The platform's country eligibility, product-category rules, KYC, payout route and contract model must be verified directly before selecting it. A platform's availability to buyers does not establish seller eligibility.

For each candidate platform, verify and record:
- Algeria seller onboarding and accepted legal forms/age/capacity requirements;
- identity/business verification and required documents;
- payout methods available to Algerian sellers, currencies, fees, minimum thresholds and withdrawal timing;
- whether the platform is the seller/Merchant of Record, a marketplace facilitator, or merely a payment processor;
- responsibility for VAT, sales tax, invoicing, refunds, chargebacks and consumer-law notices;
- whether offline desktop/PWA software, lifetime licences and licence-key/file delivery are allowed;
- platform fees, listing rules, review process, update policy and customer-support obligations;
- whether customer details and order records are available to the developer for licence fulfilment and support.

Do not choose a platform until these checks are documented from current official seller documentation and, where needed, confirmed by platform support.

## 2. Payment-provider assessment (fallback/reference only)

### First candidate: Paddle (Merchant of Record)

Paddle's current supplier-country policy says it supports software businesses except countries on its published unsupported list. Algeria does not appear on that list, but this is not a guarantee that a particular Algerian seller or business will be approved. Paddle performs onboarding, identity and business verification and can request government ID, proof of address, business information and an approved website/domain.

Paddle's help centre states that sellers can receive payouts by wire transfer or Payoneer. Payouts are monthly; the stated minimum payout threshold is USD 100 (or the equivalent threshold for GBP/EUR balances). Payoneer fees may apply. Confirm the exact account type, payout details, currency, identity-name match and eligibility directly in the seller dashboard before relying on this route.

Paddle's go-live checklist also requires a verified live account and an approved domain. Its website review expects publicly accessible terms of service, privacy policy and refund policy, plus a reachable contact email or form. The current Vercel preview is not yet a production/custom domain and those legal/contact pages are not published; the site is therefore not ready for Paddle approval.

Why it is the leading candidate: a Merchant of Record can handle buyer checkout, payment processing and transaction taxes for transactions it resells. Paddle's developer documentation describes automatic tax calculation and remittance for supported transactions. This reduces checkout and international VAT implementation work, but does not remove the seller's own Algerian tax, accounting, business-registration or foreign-exchange obligations.

### Payoneer Payment Request — limited use

Payoneer offers payment requests for business clients. Its terms state that Payment Request is for commercial business transactions and prohibit using the service for sales of goods or services to personal consumers. Therefore it is not a suitable default checkout for consumer digital downloads. It may be considered for a genuine B2B invoice only if the user's account is eligible and the transaction complies with Payoneer's current terms.

### Lemon Squeezy — do not select

Lemon Squeezy stopped accepting new store sign-ups on 16 November 2026 and says it will stop processing transactions on 31 March 2027. Despite listing Algeria among supported bank-payout countries, it is not a viable new long-term integration choice.

## 3. UK digital-content obligations to review

HMRC guidance says digital services supplied to UK consumers by a business based outside the UK can be subject to UK VAT, and a non-UK supplier making taxable supplies to UK consumers may need to register. Where a third-party platform or marketplace is responsible for the supply, that platform accounts for VAT instead of the seller. Confirm that the chosen Merchant of Record is contractually the seller for the exact transaction model.

UK consumer distance-selling rules include a 14-day cancellation period for digital content not supplied on a tangible medium. To start supplying digital content during that period and remove the cancellation right, the trader must obtain the consumer's express consent and acknowledgement that the right will be lost. The required information and confirmation must be presented at checkout and retained. Do not copy a generic refund paragraph and assume it is compliant.

The buyer's status and the exact contract matter. Do not assume that every small food business purchase is automatically outside consumer law.

## 4. Seller-side legal and tax checks

### Algerian capacity to trade — priority gate

Article 40 of the Algerian Civil Code fixes the age of civil majority at 19 years. The Ministry of Commerce says a person exercising a commercial activity must be legally capable and be an adult or an emancipated minor. Article 5 of the Commercial Code provides a route for an emancipated minor aged at least 18 to trade, subject to prior written authorisation by the parent or, where applicable, a family-council decision homologated by the court. The Ministry of Justice also describes a court-authorisation procedure for an 18-year-old seeking permission to engage in trade.

This is not automatic eligibility. Before registering a seller business, signing a Merchant of Record agreement or receiving commercial payments in the seller's own name, obtain confirmation from an Algerian lawyer/notary and the competent court or commercial registry about the exact authorisation and documents required for the seller's circumstances.

Also obtain qualified advice on:
- the legal form under which the seller in Algeria may commercialise software internationally;
- local registration, invoicing, income/corporate tax and accounting obligations;
- foreign-currency receipt, conversion, repatriation and reporting requirements;
- whether the seller's activity and chosen payout account satisfy local rules and the payment provider's terms;
- the applicable governing law and dispute venue in the customer contract.

This document is not legal or tax advice and does not establish Algerian regulatory compliance.

## 5. Required customer-facing documents

Before accepting money, prepare and review:
- seller identity and contact details;
- product description, supported jurisdiction and material limitations;
- licence/EULA and definition of Lifetime;
- total price, currency, applicable taxes and payment terms;
- cancellation, refund and digital-content immediate-supply consent flow where applicable;
- privacy notice covering website logs, checkout data and local browser storage;
- support channel and realistic response expectations;
- order confirmation and a durable copy of the contract/licence.

## 6. V1 implementation decision

Do not integrate a payment SDK or publish a checkout button on the project website. Select a marketplace/store only after verifying Algerian seller eligibility, product-category acceptance, payout, tax allocation and fulfilment support. Prefer platform-native checkout, receipts, refunds and file/key delivery. Keep payment processing outside the offline-first application; the app should receive only the resulting licence artefact after a purchase has been verified. Paddle may be evaluated only if the chosen marketplace strategy requires a separate Merchant of Record; it is not the default channel decision.

No API keys, customer payment data, webhook endpoint, payment backend or checkout code belongs in the current no-backend V1 scope.

## Official references

- Algerian Civil Code, Article 40 (official legal portal): https://premier-ministre.gov.dz/fr/document/ordonnance-n0-75-58-portant-code-civil-modifiee-et-completee
- Algerian Ministry of Commerce — conditions for commercial activity: https://www.commerce.gov.dz/fr/les-criteres-d-exercice-des-activites-commerciales
- Algerian Commercial Code, Articles 5–6: https://droit.mjustice.gov.dz/sites/default/files/Code_de_Commerce_2007.pdf
- Algerian Ministry of Justice — authorisation for a minor to engage in trade: https://www.mjustice.gov.dz/en/at-the-level-of-the-courts/
- Paddle documentation is retained only as a fallback/reference if a marketplace does not provide the required merchant-of-record service; recheck current seller-country and payout terms before any use.
- Payoneer Payment Request terms: https://pubs.payoneer.com/legal/PayoneerTermsAndConditionsEU_Aug2025.htm
- Lemon Squeezy wind-down: https://www.lemonsqueezy.com/blog/saying-goodbye-to-lemon-squeezy
- HMRC digital services VAT: https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers
- UK Consumer Contracts Regulations 2013, regulation 37: https://www.legislation.gov.uk/uksi/2013/3134/regulation/37
- GOV.UK online and distance selling: https://www.gov.uk/online-and-distance-selling-for-businesses/online-selling
