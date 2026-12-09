# Pilot and commercial validation plan — V1

**Status:** prepared; no external interviews, pilots, purchase intent or sales have been recorded.

## Objective

Test whether independent bakeries in England have a recurring, sufficiently important problem around supplier evidence, recipe revisions, allergen matrices and review traceability — and whether the current offline-first workflow solves it better than their existing spreadsheet/paper process.

This is discovery and usability research, not evidence of regulatory compliance or food-safety effectiveness.

## Pilot sequence

### A. Discovery interviews

Recruit 5 independent bakery owners, managers or people responsible for allergen information in England. Conduct text-based interviews if a live call is not practical. Do not pitch before understanding the current process.

Ask about:
1. How supplier specifications are collected, stored and checked.
2. How recipes and sub-recipes are versioned.
3. What happens when an ingredient or supplier changes.
4. How allergen information is reviewed and communicated to staff/customers.
5. How cross-contact controls are recorded and maintained.
6. What spreadsheets, paper records or software are currently used.
7. Where errors, delays or duplicated work occur.
8. What would make a new tool too risky or too difficult to adopt.
9. Whether local/offline storage is an advantage or a concern.
10. What budget owner and purchase process would apply to a tool like this.

Record anonymised notes. Do not collect supplier files, customer information or personal data during discovery.

### B. Controlled usability pilot

Invite 3–5 qualified operators to test a local build or preview with synthetic bakery data. The public Vercel preview is not approved for live business records.

Tasks:
- create an ingredient and attach synthetic supplier evidence;
- record a known allergen assertion and an unknown state;
- create a recipe from exact ingredient revisions;
- inspect the 14-category matrix;
- change an ingredient revision and find affected recipes;
- submit the affected recipe for human review;
- create a separate cross-contact register entry;
- export CSV and JSON;
- restore a JSON backup and confirm the workspace state.

Observe without coaching first. Record task completion, time, errors, misunderstandings, confidence and points where the operator falls back to their existing method.

### C. Real-world validation gate

Do not use AllergenOps as the authoritative live allergen record until a qualified England regulatory specialist has reviewed the reference data and wording, and the operator has accepted the product limitations and data-handling terms. Any real supplier documents or business records require explicit participant consent and a documented handling process. The current public preview is synthetic-data-only.

## Proposed success criteria

These are thresholds to test, not results:
- At least 4 of 5 discovery participants independently describe the evidence/change-review problem as recurring and material.
- At least 4 of 5 usability participants complete the core ingredient-to-recipe-review sequence without intervention.
- 100% of test cases with unknown allergen information remain unapproved.
- 100% of tested ingredient changes surface the expected dependent recipe review state.
- 100% of backup/restore test runs preserve the expected synthetic workspace.
- Zero unexplained data loss, silent approval, or incorrect conversion of unknown to absence.
- At least 2 qualified operators request continued access or a concrete paid-offer discussion after testing.

A small qualitative sample cannot establish market size or statistical reliability. If the thresholds are missed, fix the workflow or reconsider the positioning before scaling outreach.

## Interview scorecard

For each participant, record:
- business type and role (anonymised);
- current recordkeeping method;
- frequency of supplier/recipe changes;
- severity of the current pain (1–5);
- current workaround and switching cost;
- workflow completion and time per task;
- trust concerns and misunderstood terms;
- offline/local-storage preference;
- willingness to trial again;
- willingness to pay and who approves the purchase;
- exact objection and next action.

Separate observed behavior from stated intent. A compliment is not purchase intent; a request for a quote or paid pilot is a stronger signal.

## Outreach message — draft

Subject: Short research request — allergen records and recipe changes in independent bakeries

Hello,

I am researching how independent bakeries in England keep supplier allergen information, recipe revisions and review records connected when ingredients or suppliers change.

I am building AllergenOps, a local-first browser tool for recording ingredient evidence, maintaining 14-category recipe matrices and reviewing affected recipes. It is an early technical preview, not a certified food-safety product, and I am not asking you to replace any current process.

Would you be willing to answer a few short questions by email or text about how your bakery handles these records today? I can share the preview for a synthetic-data usability test if it is relevant.

Thank you.

## Evidence required to close Stage 14.7

- dated, anonymised interview notes from real target operators;
- usability task results and observed defects;
- prioritised feedback and changes made;
- repeat-test results after fixes;
- at least one explicit purchase/paid-pilot signal, or a documented reason the offer failed;
- no claims of validation based solely on synthetic tests, friends' opinions or website visits.

No prospect has been contacted and no sale has occurred as part of this preparation.
