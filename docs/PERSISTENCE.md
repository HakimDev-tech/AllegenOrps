# Local persistence

## Technology and boundary

The application uses the browser's native IndexedDB API. The domain layer remains independent of browser APIs; only `src/infrastructure/persistence` may access IndexedDB. No backend, cloud sync, telemetry, or remote persistence is introduced.

## Database schema and migrations

Database: `allergenops`, current schema version: `2`.

| Object store | Key | Indexes |
|---|---|---|
| `ingredientRevisions` | `id` | `ingredientId`, `status`, unique [`ingredientId`, `version`] |
| `recipeRevisions` | `id` | `recipeId`, `status`, unique [`recipeId`, `version`] |
| `auditEvents` | `id` | `revisionId`, `type`, `occurredAt`, `reviewerId` |
| `metadata` | `key` | — |

Migrations are additive and run inside the browser-provided version-change transaction:

- Version 1 creates the four object stores and their original indexes.
- Version 2 adds the non-unique `by-reviewer` audit index and records `schemaVersion: 2` in metadata.
- Existing records are not deleted or rewritten by either migration.
- Opening a database that needs an upgrade can be blocked by another open tab. The application closes connections on `versionchange`; users may need to close stale tabs and retry.

Every schema change must increment `DATABASE_VERSION` and add a deterministic migration. Never silently delete user records or repurpose an existing index.

## Repositories and integrity

- Repositories validate records with the existing Zod domain schemas before writes and after reads.
- Corrupt or structurally outdated records fail explicitly; they are not cast to domain types and returned unchecked.
- Ingredient and recipe revisions are queried by stable aggregate ID or exact revision ID.
- Review persistence writes the resulting revision and its audit event in one read-write transaction. Either both commit or neither does.
- Every review write supplies the status observed by the application use case. The repository checks that expected status inside the same read-write transaction before updating, preventing stale concurrent reviews from overwriting a newer decision.
- Audit events use `add`, not `put`, so duplicate event IDs fail instead of overwriting history.
- Direct `save` methods are low-level persistence primitives. Application use-cases must pair meaningful state transitions with an audit event.
- Revision `save` uses `add` to prevent overwriting an existing immutable revision.
- Audit events can be queried by revision or reviewer.

## Operational constraints

- IndexedDB is device-local and browser-origin scoped. Clearing site data, browser profile loss, device failure, or user/device access can destroy or alter records.
- IndexedDB is not encryption, a secure vault, tamper-proof audit storage, or a backup service.
- The application must offer explicit export/backup and restore validation before commercial release.
- Do not store customer medical information or identify individual allergy sufferers.
- Handle quota errors, blocked upgrades, unavailable storage, and transaction aborts at the application boundary.
- Keep transactions short; never await network calls or unrelated asynchronous work inside an IndexedDB transaction.
- Do not store secrets or license private keys in this database.

## Validation coverage

The persistence tests cover the current schema and migration metadata, close/reopen durability in the test IndexedDB implementation, read-time schema validation, immutable revision insertion, audit indexing, and atomic review rollback. A real-browser smoke test remains necessary before release because `fake-indexeddb` does not reproduce every browser storage, quota, lifecycle, or multi-tab behavior.
