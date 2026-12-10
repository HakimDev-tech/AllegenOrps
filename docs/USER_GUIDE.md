# AllergenOps V1 — operator guide

**Preview profile:** England · 14 regulated allergen categories
**Audience:** operators and reviewers in a single food establishment
**Document status:** operational instructions for the current preview; not a food-safety manual.

## 1. What AllergenOps is for

AllergenOps is a local recordkeeping and change-control workspace for ingredient declarations, recipes, recipe calculations, human review and operator-maintained cross-contact records.

It helps an establishment keep its own records consistent and trace changes. It does not decide whether a food is safe for a customer, independently verify supplier information, certify compliance, or replace the establishment's allergen-management procedures.

**V1 is limited to the England profile and internal operational records.** It does not generate prepacked or PPDS labels, consumer menus, or legally approved allergen statements. Do not use an export as a PPDS label.

## 2. Understand the four allergen states

| State | Meaning | Operator action |
|---|---|---|
| CONTAINS | The recorded source information confirms the allergen is present | Check the full source declaration and keep the source reference |
| MAY CONTAIN | The source carries a precautionary warning or a documented potential presence | Preserve the warning; do not convert it to CONTAINS or ABSENT_VERIFIED |
| ABSENT VERIFIED | A reviewer recorded absence within a stated evidence scope | Confirm the source actually covers the ingredient and allergen; this is not a guarantee of zero risk |
| UNKNOWN | Information is missing, unclear, stale or insufficient | Investigate; never treat UNKNOWN as absence |

The display priority is CONTAINS, then MAY CONTAIN, then UNKNOWN, then ABSENT VERIFIED. This is a display rule, not a risk score.

## 3. Add and verify an ingredient

1. Open **Ingredients** and create an ingredient record.
2. Enter the ingredient name, brand, supplier, supplier reference and the full composition / ingredient declaration available to the establishment.
3. Review all 14 allergen categories against the current supplier specification and product label. Record CONTAINS, MAY CONTAIN, UNKNOWN or ABSENT VERIFIED as supported by the evidence.
4. For every assertion, record the evidence source ID and the scope of what the evidence covers. For ABSENT VERIFIED, both fields are required.
5. Submit the ingredient for human review.
6. In **Review queue**, the reviewer checks the source and scope for all 14 categories and deliberately verifies or rejects the revision.

The application records the configured local operator attribution label and timestamp. The label is self-declared, editable and not authenticated; it is not proof of who performed the review. The application does not retrieve, authenticate or independently validate supplier documents. A VERIFIED ingredient may still contain UNKNOWN assertions; VERIFIED means the record was reviewed, not that every allergen is absent or known.

### Evidence discipline

- Use current supplier specifications and labels, not memory or assumptions. Check relevant ingredient declarations and processing aids where the supplier information identifies them.
- Record the exact product/brand and supplier context. Similar-looking products may have different formulations.
- Preserve specific cereal and nut types in the full composition and source records. The current application does not have dedicated structured subtype fields.
- Do not infer a legal exemption from an ingredient name.
- For sulphur dioxide / sulphites, the regulated threshold is more than 10 mg/kg or 10 mg/litre as total SO2 in the food as proposed ready for consumption or reconstituted as instructed. The application does not calculate this threshold. Escalate unclear cases and use reliable quantitative evidence.
- If a source is incomplete or ambiguous, keep the state UNKNOWN.

## 4. Create and manage recipes

1. Open **Recipes** and create a recipe.
2. Add the exact ingredient revisions used and any approved sub-recipe revisions. Enter quantities and units as operational recipe data.
3. Run the allergen calculation. The calculation follows the selected ingredient and sub-recipe revisions; it does not infer ingredient composition from quantities.
4. Inspect the 14-category result and its source provenance.
5. Submit the calculated draft for human review.
6. The reviewer checks the source records, unresolved states and recipe details before approving or rejecting it.

An UNKNOWN result blocks approval. An ingredient or sub-recipe that is not in the required verified/approved state also blocks approval. An approval is an internal workflow decision only.

### When an ingredient changes

AllergenOps creates successor revisions for dependent recipes rather than silently replacing an approved version. The propagated recipe is an uncalculated draft. Recalculate it, inspect the new result, then submit it for a new human review. The previous approved revision remains in history.

Never continue using an old export after an ingredient, recipe, supplier specification or process has changed. Generate and review a fresh export.

## 5. Record cross-contact separately

Use **Cross-contact** to record operator-identified potential transfer routes, such as shared equipment, storage, handling or process stages.

For each record, describe the situation, allergen scope, declared controls, responsible person and review due date. A human operator activates the record. Changes to an active record require a new review; retirement preserves the history.

The register is not a risk assessment and does not test whether controls work. It does not replace cleaning procedures, segregation, supplier checks, staff training or other food-safety controls. An empty register does not mean that cross-contact is impossible or absent.

## 6. Review and export records

Use **Exports** to create:

- a 14-category recipe allergen matrix CSV;
- an ingredient allergen register CSV;
- a cross-contact register CSV;
- a print-ready recipe matrix that can be saved as PDF through the browser.

Before using an export, check:

- the establishment's current records are loaded;
- the selected recipe revision is the intended current revision;
- its workflow status is appropriate for the intended internal use;
- the calculation is complete and current;
- every UNKNOWN, MAY CONTAIN, unresolved source or unverified dependency is understood;
- the separate cross-contact section has been reviewed.

Exports are point-in-time records. They are not digitally signed, sealed, tamper-proof, legally approved labels, PPDS labels or certificates. The printable matrix uses generic category names; it is not a complete consumer-facing allergen statement where specific cereal or nut types must be given. Do not distribute it as a substitute for the establishment's legally appropriate consumer information.

## 7. Back up and restore the workspace

1. Open **Data & backup** and create an encrypted workspace backup regularly.
2. Choose a unique, high-entropy passphrase (at least 12 characters; preferably several random words) and confirm it.
3. Store the backup separately from the device and store the passphrase separately from the backup, under the establishment's access controls.
4. AllergenOps does not store or recover the passphrase. If it is lost, the encrypted backup cannot be decrypted.
5. Compatible historical plaintext backups can still be imported; protect any such files manually.
6. Before restoring, confirm that the selected file is the intended backup and that replacing the current workspace is acceptable. Enter the passphrase for encrypted files.
7. Restore replaces the local workspace; it does not merge records.

The live workspace remains in this browser's IndexedDB and is not encrypted at rest by AllergenOps. Clearing site data, browser storage eviction, device loss or private-browsing restrictions can remove records. Use a dedicated operating-system account, full-disk encryption and controlled browser-profile access on any device holding business records. Offline app-shell availability does not make local data indestructible. Keep independent encrypted backups.

## 8. Daily operating checklist

- [ ] Check deliveries, supplier labels and specifications before use.
- [ ] Record substitutions and formulation changes before preparing affected products.
- [ ] Ensure recipes and sub-recipes reflect the actual production specification.
- [ ] Recalculate and re-review affected recipes after changes.
- [ ] Keep the cross-contact register current and review due dates.
- [ ] Ensure staff know where the current allergen information is held and when to escalate questions.
- [ ] Provide consumers with accurate information through the correct process for the food type and sales channel.
- [ ] Handle PPDS and prepacked products through a separate, compliant labelling process.
- [ ] Back up the local workspace and control exported files.

## 9. What the operator remains responsible for

The food business operator remains responsible for accurate allergen information, supplier checks, recipe and process control, prevention and management of cross-contamination, staff training, consumer communication, legal classification of food products and compliance with applicable requirements.

Do not tell a customer that a food is safe, allergen-free or free from cross-contact solely because AllergenOps shows ABSENT VERIFIED or APPROVED. If information cannot be confirmed, do not guess; follow the establishment's escalation procedure and do not provide an unsupported assurance.

## 10. Official guidance

- [FSA allergen guidance for food businesses](https://www.gov.uk/government/publications/allergen-guidance-for-food-businesses)
- [FSA technical guidance on food allergen labelling and information requirements](https://www.gov.uk/government/publications/food-allergen-labelling-and-information-requirements-technical-guidance/food-allergen-labelling-and-information-requirements-technical-guidance)
- [FSA best practice for non-prepacked foods](https://www.gov.uk/government/publications/allergen-information-for-non-prepacked-foods-best-practice/allergen-information-for-non-prepacked-foods-best-practice)
- [FSA PPDS guidance](https://www.gov.uk/government/publications/introduction-to-allergen-labelling-for-ppds-food)

Always check the current official guidance. This guide does not replace it.
