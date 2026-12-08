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
- `src/application`: orchestration, use cases, application errors, audit contracts and repository ports.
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

## Application workflows
- Initial ingredient and recipe revisions are version 1 and are created with an audit event in the same IndexedDB transaction.
- Ingredient revisions preserve the aggregate ID and increment the version. A change-impact plan is built from exact revision references and persisted as one atomic change set with its audit event.
- Recipe calculations create a new immutable DRAFT revision. The stored calculation includes the calculation engine version and exact source revision IDs; unresolved dependencies remain visible and block submission.
- Recipe recalculation checks the source revision's version and status inside the same transaction that inserts the successor and audit event.
- Current recipe roots are selected deterministically as the highest stored version for each recipe aggregate, excluding SUPERSEDED revisions.
- Review state transitions continue to use expected-status checks and atomic revision-plus-audit writes.

## Change impact
Application workflows mark dependent current recipes for review bottom-up. Approved source snapshots remain intact. Multi-record writes are transactional. The change-set transaction checks the source ingredient's expected version/status and every impacted recipe's expected revision, version and status before inserting the new ingredient revision, all proposed recipe revisions and the audit event. If any precondition or insert conflicts, the entire transaction aborts.

## Deferred
Authentication, sync, collaboration, licensing enforcement, PDF layouts and non-England profiles.
