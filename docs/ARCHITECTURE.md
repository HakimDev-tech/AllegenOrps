# Architecture

## Decision
Modular client-side architecture. Domain core has no dependency on React, browser APIs, IndexedDB, PDF generation or network services. Dependencies point inward.

```text
React UI -> Application use-cases -> Domain model
                  |                    ^
                  v                    |
        Persistence / Export adapters -+
```

## Modules
- `src/domain/allergens`: jurisdiction profile and allergen states.
- `src/domain/ingredients`: ingredient revisions and validation.
- `src/domain/recipes`: versioned recipe graph and deterministic aggregation.
- `src/domain/shared`: domain errors.
- `src/application`: future orchestration and transactions.
- `src/infrastructure`: future IndexedDB, import/export adapters.
- `src/presentation`: future React UI.

## Invariants
IDs are stable; revisions are immutable snapshots; calculations consume exact ingredient/recipe revisions; missing data is UNKNOWN, never negative; calculation never approves; cross-contact is independent; pure inputs yield deterministic outputs.

## Storage and offline
Production persistence is intended to use IndexedDB. It is not a secure vault and may be modified or lost through device access. Backups and restore validation are mandatory. V1 has no cloud sync, telemetry or server dependency.

## Change impact
Application workflows must create new ingredient revisions and mark dependent current recipes for review. Approved snapshots remain intact. Multi-record writes must be transactional.

## Deferred
Authentication, sync, collaboration, licensing enforcement, PDF layouts and non-England profiles.
