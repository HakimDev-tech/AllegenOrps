# Support operations — V1

## Current status

The repository is private, so GitHub Issues are an internal engineering triage channel, not a customer support channel. A public customer-facing support address or intake channel has not been configured. Do not publish paid offers until customers have a working support contact.

No response-time SLA, maintenance promise or support duration is currently offered.

## Internal triage workflow

1. Record the affected app build/preview URL, browser and version, operating system, online/offline state and concise reproduction steps.
2. Reproduce using synthetic data in a clean browser profile where possible.
3. Classify impact before assigning priority.
4. Link the issue to the affected workflow, tests and release milestone.
5. Add a regression test for confirmed defects where practical.
6. Verify the fix in the affected browser workflow and record the tested build.
7. Close only after the reproduction no longer occurs and any required data-integrity check passes.

## Severity

- **P0 — critical:** suspected data loss/corruption, unauthorised disclosure, exploitable security defect or materially misleading allergen output. Stop affected release activity; preserve evidence; do not ask the reporter to upload a workspace backup.
- **P1 — blocker:** a primary ingredient, recipe, review, backup or restore workflow cannot be completed and no safe workaround exists.
- **P2 — major:** a core workflow is degraded but a safe workaround exists.
- **P3 — minor:** cosmetic, copy or low-impact usability defect.

These are internal triage labels, not response-time commitments.

## Data-handling rules for support

- Never request passwords, payment details, personal data, customer records or raw supplier specifications in an issue.
- Never request a JSON workspace backup: it may contain commercially sensitive business records and is plaintext.
- Ask for a synthetic reproduction or redacted screenshot instead.
- Do not claim remote access to a user's browser or local IndexedDB.
- If data may be lost, tell the operator to stop making further changes and preserve any existing backup before attempting recovery.

## Before commercial launch

Configure and test a customer-facing channel, publish a support policy, define coverage and response expectations, set an escalation path for suspected security/data-integrity incidents, and decide whether support is included in the Lifetime offer. None of these is currently promised.
