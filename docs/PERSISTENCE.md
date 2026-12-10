# Local persistence

## Technology and boundary

The application uses the browser's native IndexedDB API. The domain layer remains independent of browser APIs; only `src/infrastructure/persistence` may access IndexedDB. No backend, cloud sync, telemetry, or remote persistence is introduced.

## Database schema and migrations

Database: `allergenops`, current schema version: `3`.

| Object store | Key | Indexes |
|---|---|---|
| `ingredientRevisions` | `id` | `ingredientId`, `status`, unique [`ingredientId`, `version`] |
| `recipeRevisions` | `id` | `recipeId`, `status`, unique [`recipeId`, `version`] |
| `auditEvents` | `id` | `revisionId`, `type`, `occurredAt`, `reviewerId` |
| `crossContactRevisions` | `id` | `recordId`, `status`, `recipeId`, unique [`recordId`, `version`] |
| `metadata` | `key` | — |

Migrations are additive and run inside the browser-provided version-change transaction:

- Version 1 creates the four object stores and their original indexes.
- Version 2 adds the non-unique `by-reviewer` audit index and records `schemaVersion: 2` in metadata.
- Version 3 adds the `crossContactRevisions` store and its record, status, recipe and unique record/version indexes, then records `schemaVersion: 3`.
- Cross-contact lifecycle events use the existing audit event store and indexes.
- Existing records are not deleted or rewritten by migrations.
- Opening a database that needs an upgrade can be blocked by another open tab. The application closes connections on `versionchange`; users may need to close stale tabs and retry.

Every structural schema change must increment `DATABASE_VERSION` and add a deterministic migration. Never silently delete user records or repurpose an existing index.

## Repositories and integrity

- Repositories validate records with the existing Zod domain schemas before writes and after reads.
- Corrupt or structurally outdated records fail explicitly; they are not cast to domain types and returned unchecked.
- Ingredient and recipe revisions are queried by stable aggregate ID or exact revision ID; full-list reads are used only to build the local dependency graph.
- Initial revision plus audit event writes are atomic.
- Ingredient change-impact writes validate all proposed records first, then atomically compare the complete recipe graph snapshot (revision IDs, aggregate IDs, versions, statuses and dependency lines) used during planning with the current recipe store. Added, removed or structurally changed recipe revisions cause the transaction to abort, preventing a concurrent recipe creation or edit from escaping impact propagation.
- The same transaction checks the source ingredient's expected version/status and each impacted recipe's expected revision ID, aggregate ID, version and status before inserting the new ingredient revision, all impacted recipe revisions and one audit event.
- Recipe recalculation creates a new immutable revision and audit event atomically, conditional on the source revision still being the latest version and having the expected status and aggregate ID.
- Recipe review transitions check the expected status and latest aggregate version in the same transaction; historical DRAFT or REVIEW_REQUIRED revisions cannot be submitted, approved or rejected as if current.
- Review persistence writes the resulting revision and its audit event in one read-write transaction. Every review write supplies the status observed by the application use case; the repository checks it inside the transaction to prevent stale transitions.
- Audit events use `add`, not `put`, so duplicate event IDs fail instead of overwriting history.
- Revision creation uses `add` to prevent overwriting an existing immutable revision.
- Audit events can be queried by revision or reviewer. The audit trail is append-only through repository APIs, but remains user-modifiable through browser storage tools.

## Operational constraints

- IndexedDB is device-local and browser-origin scoped. Clearing site data, browser profile loss, device failure, or user/device access can destroy or alter records.
- IndexedDB is not encryption, a secure vault, tamper-proof audit storage, or a backup service.
- The application must offer explicit export/backup and restore validation before commercial release.
- Do not store customer medical information or identify individual allergy sufferers.
- Handle quota errors, blocked upgrades, unavailable storage, and transaction aborts at the application boundary.
- Keep transactions short; never await network calls or unrelated asynchronous work inside an IndexedDB transaction.
- Do not store secrets or license private keys in this database.

## Validation coverage

Persistence tests cover schema migration metadata through v3 (including v2-to-v3 data preservation), close/reopen durability in the test IndexedDB implementation, read-time schema validation, immutable revision insertion, audit indexing, atomic review rollback, atomic ingredient change-impact commit/rollback, stale aggregate and complete recipe-graph detection, atomic recipe-successor/review writes, and cross-contact successor concurrency. Application tests cover audited creation, calculation provenance, graph-derived submission/approval guards, change-impact orchestration, cross-contact lifecycle transitions and recipe-reference validation. A real-browser smoke test remains necessary because `fake-indexeddb` does not reproduce every browser storage, quota, lifecycle, or multi-tab behavior.


## Workspace backup format

The application exports a version-2 JSON envelope containing the England allergen profile identifier/version and complete snapshots of ingredient revisions, recipe revisions, cross-contact revisions, audit events and metadata. Backup creation reads all managed stores in one readonly transaction and validates the resulting records and references before download.

Restore validates the envelope, every domain record, unique IDs and aggregate versions, the schema-version marker, recipe dependency references, recipe-cycle constraints, cross-contact recipe references and audit revision references before opening a write transaction. It then replaces all five managed stores in one IndexedDB read-write transaction. Any constraint or transaction failure aborts the complete restore; no merge is attempted. A restore replaces the local workspace and must be explicitly confirmed in the UI.

New exports are encrypted JSON envelopes using AES-256-GCM with a 256-bit key derived from a user-supplied passphrase using PBKDF2-HMAC-SHA-256 (310,000 iterations), a fresh 128-bit random salt and a fresh 96-bit random IV per export. The authenticated encryption tag detects ciphertext modification. The passphrase is not stored; losing it makes that backup unrecoverable. Compatible historical plaintext backups remain importable for migration, but new exports are encrypted. Encryption protects exported backup files only: IndexedDB records remain unencrypted at rest, and the local audit trail remains user-modifiable. Encrypted files are subject to the 25 MB restore limit. The backup format is versioned independently from the IndexedDB schema. Version-1 backups are accepted and normalized to schema marker 3 with an empty cross-contact store; version-2 backups include cross-contact revision history. Other incompatible versions are rejected.


## Cross-contact repository

Cross-contact revisions are validated with the dedicated domain schema on reads and writes. Creation and successor revision plus lifecycle audit event are committed atomically. The repository checks the expected source revision, status, stable record ID and latest version in the same transaction. The UI queries full history but presents the latest revision by default. Recipe-scoped records reference a stable recipe aggregate ID; application use cases verify that the aggregate exists and is not superseded.
