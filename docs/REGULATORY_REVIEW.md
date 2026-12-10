# Regulatory review — England V1 profile

**Review date:** 9 December 2026
**Product profile:** `GB-ENG-FSA-14`, version 1
**Review status:** desk review against published FSA and legislation sources; **not legal approval**.

## 1. Executive conclusion

The application's 14-category catalogue corresponds to the 14 allergen categories identified in current Food Standards Agency (FSA) guidance for England. The product's conservative data rules — preserving UNKNOWN, requiring evidence for ingredient verification, versioning recipes, requiring human review, and keeping cross-contact declarations separate from ingredient composition — are appropriate operational safeguards.

This does **not** establish that an establishment complies with food law. The current preview is an internal recordkeeping and change-control aid. It does not provide a complete allergen-management system, issue legally compliant consumer labels, assess all food hazards, validate controls, or replace the food business operator's responsibilities.

The current V1 scope excludes prepacked food and prepacked for direct sale (PPDS) labelling. This is a material limitation for bakeries: products packaged on the premises before the customer selects or orders them may fall within PPDS rules. Do not use AllergenOps exports as PPDS labels.

## 2. Regulatory reference frame

The FSA's technical guidance, updated 3 November 2026, explains that the framework for England and Wales is principally assimilated Regulation (EU) No 1169/2011 together with the Food Information Regulations 2014 (FIR). The FSA guidance covers prepacked, non-prepacked and PPDS foods and distinguishes legal requirements from best-practice recommendations.

For non-prepacked food, mandatory allergen information must be accurate, available and easily accessible. The minimum legal method can vary; where information is provided orally, the business must display the required sign indicating that details can be obtained from staff. The FSA's 2025 best-practice guidance recommends written allergen information supported by a conversation. For distance selling, written information is expected both before ordering and at delivery under the FSA guidance.

PPDS food has a separate labelling regime. In general, food packaged before the consumer selects or orders it, at the same premises where it is offered or sold, requires a label bearing the name of the food and an ingredients list with the regulated allergens emphasised. The precise classification of a product depends on the facts and must be checked against current FSA guidance.

## 3. Catalogue review

The current catalogue contains these 14 categories:

1. Cereals containing gluten
2. Crustaceans
3. Eggs
4. Fish
5. Peanuts
6. Soybeans
7. Milk
8. Nuts
9. Celery
10. Mustard
11. Sesame
12. Sulphur dioxide / sulphites
13. Lupin
14. Molluscs

### Important interpretation rules

- **Cereals and nuts:** FSA guidance says that when allergen information is expressed in words, the specific cereal or nut should be provided. The current data model has a free-text composition field and a generic category assertion; it does not have a dedicated structured subtype field. The printable matrix therefore must not be treated as a complete consumer-facing allergen statement where a specific cereal or nut needs to be identified. Staff must consult the full ingredient declaration and supplier evidence and communicate the specific type through a separately controlled, accurate process.
- **Peanuts and tree nuts:** These are separate categories and must remain separate. The tree-nut category covers the named nuts in the FSA list; do not infer one from the other.
- **Sulphur dioxide / sulphites:** The regulated threshold is more than 10 mg/kg or 10 mg/litre, expressed as total SO2, calculated for the product as proposed ready for consumption or as reconstituted according to manufacturer instructions. The application does not calculate concentration or determine whether the threshold is exceeded. Do not mark this category based solely on the presence of a sulphite-related ingredient without adequate quantitative evidence and a competent interpretation.
- **Exemptions:** The FSA list contains specific exemptions for certain derivatives and uses. AllergenOps does not implement a legal exemption engine. Operators must rely on accurate supplier/product information and specialist interpretation; the application must not infer exemptions from ingredient names.

## 4. Product capability and boundary assessment

| Area | Current V1 capability | Regulatory/product boundary |
|---|---|---|
| 14-category catalogue | Fixed England profile | Correct category count; legal interpretation and exemptions are not automated |
| Ingredient records | Composition text, supplier/brand fields, 14 assertions, evidence source and scope | Evidence is entered by the operator; the application does not fetch or authenticate supplier documents |
| Ingredient verification | Human review and timestamped local attribution | Review records an operator decision; it is not independent verification or certification |
| Recipes | Versioned ingredients/sub-recipes and deterministic propagation | Correctness depends on accurate source data and real-world recipe execution |
| Recipe approval | Complete current calculation and verified dependencies required; human approval | Approval is an internal workflow state, not a legal or safety approval |
| Cross-contact | Separate versioned operator-maintained register | No risk scoring, cleaning validation, control-effectiveness testing or guarantee of prevention |
| Exports | Local CSV registers and printable recipe matrix with provenance and warnings | Point-in-time operational records; not legal labels, PPDS labels, certificates or tamper-proof evidence |
| Storage | Local IndexedDB; encrypted AES-256-GCM backup exports; validated restore; self-declared local operator attribution | Live IndexedDB is not encrypted at rest; no authenticated users, cloud backup, tamper-proof audit trail or access-control roles |
| PPDS / prepacked | Excluded | No label generation or validation; separate process required |

## 5. Mandatory operator controls outside the application

A food business using the preview must continue to operate its own procedures for at least:

- checking supplier specifications, product labels, delivery substitutions and ingredient changes;
- keeping full ingredient information, including specific cereal and nut types and other ingredients customers may ask about;
- ensuring recipes are made to the recorded specification and updating records when ingredients or methods change;
- preventing and managing cross-contamination through suitable premises, storage, handling, cleaning, equipment and staff procedures;
- ensuring staff are trained, know where current information is held, and know when to escalate a question rather than guess;
- providing accurate consumer information through the correct channel for each food type and sales method;
- separately identifying PPDS and prepacked products and applying their applicable labelling requirements;
- retaining and controlling records, backups and printed exports.

An empty register, missing evidence, UNKNOWN state, or ABSENT_VERIFIED assertion is not proof that a food is safe for a particular person or that cross-contact cannot occur.

## 6. Regulatory change monitoring

On 20 November 2026, the UK and EU signed a Sanitary and Phytosanitary (SPS) Agreement. The FSA's allergen guidance page states that rules may change and that further guidance will be published. This review is therefore time-bounded. Re-check official guidance and applicable legislation before any commercial release and whenever the FSA publishes an update.

**Release gate:** obtain a documented review from a qualified England food-information / food-safety specialist. The review must specifically cover the product's intended bakery use, non-prepacked workflow, PPDS exclusion, cereal/nut specificity, sulphite threshold handling, ingredient exemptions, consumer information outputs, cross-contact wording and all claims made in the UI and marketing.

## 7. Official sources

All sources below were consulted on 9 December 2026. Official guidance can change; the live source takes precedence over this summary.

1. [FSA — Food allergen labelling and information requirements: technical guidance](https://www.gov.uk/government/publications/food-allergen-labelling-and-information-requirements-technical-guidance/food-allergen-labelling-and-information-requirements-technical-guidance) — updated 3 November 2026.
2. [FSA — Allergen guidance for food businesses](https://www.gov.uk/government/publications/allergen-guidance-for-food-businesses) — updated 23 November 2026; includes notice of the UK–EU SPS Agreement.
3. [FSA — Allergen Information for Non-Prepacked Foods Best Practice](https://www.gov.uk/government/publications/allergen-information-for-non-prepacked-foods-best-practice/allergen-information-for-non-prepacked-foods-best-practice) — published 24 February 2025.
4. [FSA — Allergen checklist for food businesses](https://www.gov.uk/government/publications/allergen-checklist-for-food-businesses) — last updated 23 July 2026.
5. [FSA — Introduction to allergen labelling for PPDS food](https://www.gov.uk/government/publications/introduction-to-allergen-labelling-for-ppds-food) — last updated 17 July 2026.
6. [Food Information Regulations 2014, regulation 5](https://www.legislation.gov.uk/uksi/2014/1855/regulation/5) — non-prepacked and PPDS food allergen information.
7. [GOV.UK — Running a food business: allergies](https://www.gov.uk/running-food-business/allergies).

---
This document is a product review record, not legal advice, an official interpretation, or confirmation of regulatory compliance.
