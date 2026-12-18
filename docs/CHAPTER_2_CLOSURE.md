# Chapter 2 — technical completion and release-candidate closure

**Project:** AllergenOps V1  
**Repository:** HakimDev-tech/AllegenOrps  
**Branch:** release/final-commercial-build  
**Closure date:** 18 December 2026  
**Disposition:** CLOSED — technical release-candidate preparation and automated verification complete.

## Objective

Deliver a coherent, documented V1 technical candidate with frozen scope, explicit safety boundaries, reproducible build checks, automated regression coverage, release artifact integrity evidence and customer handover documentation.

## Completed

- V1 scope and England-only 14-category reference profile documented and frozen.
- Safety semantics and limitations documented, including UNKNOWN not meaning absence, human review, separate cross-contact records, no PPDS label generation, no supplier authentication, no certification and no cloud backup.
- Product workflow, architecture, data model, operator guide, quick start, operations/recovery runbook and customer handover checklist prepared.
- Proprietary offer specification and legal-review-only EULA draft documented without claiming legal approval or retroactively revoking historical MIT grants.
- Vite upgraded to patched 7.3.8 and lockfile synchronized.
- CI run #831 passed on candidate commit `45f73e90eab7825b3803297c4a6722b1d6f21aa9`: dependency installation, dependency audit, TypeScript, unit tests, production build, browser integration, archive assembly/content verification, SHA-256 verification and artifact publication.
- Candidate artifact published as `allergenops-v1-candidate`, artifact ID `17240039635`, 194,675 bytes, digest `sha256:85a01d0fcf79d74406cb479e0fdc130b8d6e488c461eaca486cf27b7626f5842`.
- README, release-candidate record and delivery specification synchronized with the successful CI evidence.

## Evidence

- Workflow: https://github.com/HakimDev-tech/AllegenOrps/actions/runs/50330609720
- Candidate commit: https://github.com/HakimDev-tech/AllegenOrps/commit/45f73e90eab7825b3803297c4a6722b1d6f21aa9
- Artifact expiry: 17 January 2027 (UTC).

## Deferred to the correct release/handover gates

These items are not silently marked as passed and do not invalidate the successful automated CI run:

1. Clean browser-profile installation and first-run acceptance on the actual target browser/device.
2. Real-device backup/restore and storage-quota pressure/recovery exercise.
3. Full production dependency licence and NOTICE reconciliation.
4. Complete provenance/chain-of-title review, including prior public distributions.
5. Qualified England food-information specialist review of intended workflows and claims.
6. Final legal approval of EULA, seller/customer terms, privacy and consumer/B2B checkout disclosures.

Each item has its own evidence requirement. Do not fabricate a pass, and do not describe an external review as a CI failure.

## Explicit exclusions

- No merge to main.
- No deployment or hosting change.
- No repository visibility change.
- No work on Chapter 3 (seller/payment matters).
- No start of later marketing/sales chapters.
- No claim of regulatory certification, legal clearance, independent security audit or paid-distribution approval.

## Closure decision

Chapter 2 is complete for its defined technical objective: a documented V1 candidate has passed the exact-commit automated pipeline and its CI artifact has been published and checksummed. The remaining items are operational, specialist, provenance and legal release gates. They must be handled transparently at handover/distribution and must not be used to pretend that the completed engineering work has not been done.

**Final status: CHAPTER 2 CLOSED — TECHNICAL RC VERIFIED. NOT A LEGAL OR REGULATORY APPROVAL TO SELL FOR OPERATIONAL FOOD-SAFETY USE.**
