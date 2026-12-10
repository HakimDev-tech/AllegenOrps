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
- `src/domain/cross-contact`: versioned operator-maintained cross-contact records and validation, independent of composition aggregation.
- `src/domain/workflow`: verification and approval transitions.
- `src/domain/shared`: domain errors.
- `src/application`: orchestration, use cases, application errors, audit contracts and repository ports.
- `src/infrastructure/persistence`: browser IndexedDB schema, migrations and repositories.
- `src/presentation`: React UI, styles and presentation-boundary documentation. The workspace provides overview, ingredient and recipe lists, ingredient creation/revision forms, recipe composition, allergen calculation results, review queue, cross-contact register and operational export center. Export row builders are pure presentation adapters; CSV download and browser print are kept at the UI boundary.

## Dependency rules
- Presentation may call application use cases; it must not call repositories or domain transition functions directly.
- Application depends on domain contracts and repository ports, never on IndexedDB or React.
- Infrastructure implements repository ports and owns browser storage APIs.
- Domain remains pure and framework-independent.

## Invariants
IDs are stable; revisions are immutable snapshots; calculations consume exact ingredient/recipe revisions; missing data is UNKNOWN, never negative; calculation never approves; cross-contact is independent; pure inputs yield deterministic outputs.

## Storage and offline
Production persistence uses browser-native IndexedDB, schema version 5. A Vite build plugin emits a same-origin service worker that precaches the generated application shell and static assets. Navigations use network-first with a cached app-shell fallback; same-origin static resources use cache-first. The first visit requires a network connection and service-worker installation. Workspace records remain in IndexedDB. The persistent workspace is an AES-256-GCM encrypted snapshot. After operator authentication it is decrypted into a volatile in-memory IndexedDB instance; every committed write persists a new encrypted snapshot. The local vault is not a remote backup service and can still be lost through device failure or deletion. V1 has no cloud sync, telemetry or server dependency.

## Application workflows
- Initial ingredient and recipe revisions are version 1 and are created with an audit event in the same IndexedDB transaction.
- Ingredient revisions preserve the aggregate ID and increment the version. A change-impact plan is built from exact revision references and persisted as one atomic change set with its audit event.
- Recipe calculations create a new immutable DRAFT revision. Calculation engine version 2 stores exact source ingredient revision IDs. Missing dependencies remain UNKNOWN and are returned to the UI for repair; existing version-1 snapshots are stale and must be recalculated before review.
- Submission and approval contexts are derived by the application from the persisted dependency graph; callers cannot supply or override unresolved dependency IDs. The application compares the stored allergen snapshot with a fresh deterministic aggregation before review.
- Only the latest recipe revision can enter or complete review. Repository transactions re-check the aggregate's latest version to close the race between graph loading and review persistence.
- Recipe recalculation checks the source revision's version and status inside the same transaction that inserts the successor and audit event.
- Current recipe roots are selected deterministically as the highest stored version for each recipe aggregate, excluding SUPERSEDED revisions.
- Review state transitions continue to use expected-status checks and atomic revision-plus-audit writes.

## Change impact
Application workflows mark dependent current recipes for review bottom-up. Approved source snapshots remain intact. Multi-record writes are transactional. The application supplies the exact recipe-graph snapshot used to construct the plan, including every stored recipe revision's ID, aggregate ID, version, status and dependency lines. The transaction compares that complete snapshot with the current recipe store before writing. This detects newly added, removed or structurally changed recipe revisions, including a newly created recipe that would otherwise be omitted from propagation. It also checks the source ingredient's expected version/status and every impacted recipe's expected revision, version and status. Any mismatch aborts the ingredient revision, all proposed recipe revisions and the audit event together.

## Deferred
Remote identity, cloud sync, collaboration, licensing enforcement, external audit anchoring, embedded PDF generation and non-England profiles. The current printable matrix delegates PDF creation to the browser's print dialog.

## Review interface
The React review queue is an explicit human decision surface. Ingredient verification displays the 14 allergen assertions and their evidence source/scope before enabling verification. Ingredient and recipe rejection require a reason. Recipe submission is available from the recipe list after calculation; approval is available only from the review queue. Application and IndexedDB guards remain authoritative, including latest-revision checks. Every operational action receives the ID of the authenticated local operator. Reviewer actions and cross-contact activation/retirement require the ADMIN or REVIEWER role. Local accounts do not establish legal identity outside this browser profile.

## Backup and restore
The data-management interface uses a versioned, validated JSON backup adapter. Export snapshots all managed stores in one readonly transaction. Restore performs complete structural and dependency validation before atomically replacing ingredient revisions, recipe revisions, audit events and metadata. The UI requires explicit destructive-action confirmation and refreshes its in-memory view after a successful restore. No cloud sync or merge behavior is introduced.

## Cross-contact register
Cross-contact records use their own IndexedDB object store and immutable revision lifecycle. A record may apply to the workspace or a stable recipe aggregate. Creation and successor transitions write a lifecycle audit event atomically. Only the latest revision may be revised, activated or retired; IndexedDB rechecks the expected source revision, status and aggregate version inside the write transaction. Activating requires declared controls, a responsible person, a review due date and explicit reviewer attribution. Editing an active record creates a REVIEW_REQUIRED successor. Cross-contact data is not consumed by the recipe allergen aggregation engine and never produces an automated risk score or safety guarantee.


## Commercial hardening notes
- Backup exports use AES-256-GCM with PBKDF2-HMAC-SHA-256 (310,000 iterations), a fresh random salt and IV per export. The passphrase is not persisted. Historical plaintext backups remain importable for compatibility.
- This encryption applies only to exported backup files. Live IndexedDB records remain readable to anyone with access to the browser profile or developer tools; it is not encryption at rest.
- IndexedDB business writes request strict transaction durability where supported and fall back to standard read-write transaction semantics when the browser rejects the durability option. This is not a guarantee against hardware failure, eviction or user deletion.
- The local audit log remains mutable by a sufficiently privileged local user. It is operational traceability, not a tamper-proof or externally anchored evidentiary ledger.
- The current application writes the fixed local actor identifier `local-operator`; it is a placeholder for traceability, not authentication, authorization or proof of human identity.


## Local vault, operator identity and audit integrity

- The persistent IndexedDB database contains operator account records, a single AES-256-GCM encrypted workspace snapshot, and non-sensitive schema metadata. Business records and audit events are not stored in persistent IndexedDB as plaintext.
- The first administrator provisions a random 256-bit workspace key. Each local operator has a PBKDF2-HMAC-SHA-256 password verifier and an AES-GCM-wrapped copy of that workspace key. Passwords are never stored.
- Successful authentication unwraps the workspace key into memory and opens a fresh isolated `fake-indexeddb` factory. The in-memory database is not persisted to browser storage. A Web Locks exclusive lock prevents concurrent tabs from overwriting one another's snapshots.
- Each committed write transaction triggers a serialized encrypted snapshot flush. If the flush fails, the write operation reports failure; the application must not treat the change as durably committed.
- The audit chain uses HMAC-SHA-256 with the workspace key. The chain head is updated in the same IndexedDB transaction as each business change and audit event. Startup verification blocks the workspace when the chain and events disagree.
- HMAC chaining detects unauthorized offline edits to stored events, but it does not provide external timestamping or legal non-repudiation. An attacker who obtains an unlocked vault key can recompute the chain.
- Losing all operator passwords makes the encrypted workspace unrecoverable. The user must retain independent encrypted backups and their backup passphrases.
