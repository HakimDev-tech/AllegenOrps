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
- `src/domain/allergens`: England allergen profile and allergen states.
- `src/domain/ingredients`: ingredient revisions and validation.
- `src/domain/recipes`: versioned recipe graph and deterministic aggregation.
- `src/domain/workflow`: verification and approval transitions.
- `src/domain/shared`: domain errors.
- `src/application`: orchestration, use cases, application errors and repository ports.
- `src/infrastructure/persistence`: browser IndexedDB schema, migrations and repositories.
- `src/presentation`: React UI.

## Dependency rules
- Presentation may call application use cases; it must not call repositories or domain transition functions directly.
- Application depends on domain contracts and repository ports, never on IndexedDB or React.
- Infrastructure implements repository ports and owns browser storage APIs.
- Domain remains pure and framework-independent.

## Invariants
IDs are stable; revisions are immutable snapshots; calculations consume exact ingredient/recipe revisions; missing data is UNKNOWN, never negative; calculation never approves; cross-contact is independent; pure inputs yield deterministic outputs.

## Storage and offline
Production persistence uses browser-native IndexedDB, schema version 2. It is not a secure vault and may be modified or lost through device access. Backups and restore validation are mandatory. V1 has no cloud sync, telemetry or server dependency.

## Change impact
Application workflows must create new ingredient revisions and mark dependent current recipes for review. Approved snapshots remain intact. Multi-record writes must be transactional. Review state and its audit event are persisted atomically. Review persistence uses an expected-status check inside the write transaction to reject stale concurrent transitions.

## Deferred
Authentication, sync, collaboration, licensing enforcement, PDF layouts and non-England profiles.
