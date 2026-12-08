# Local persistence

## Technology and boundary

V1 uses the browser's native IndexedDB API. The domain layer remains independent of browser APIs; only `src/infrastructure/persistence` may access IndexedDB. No backend, cloud sync, telemetry, or remote persistence is introduced.

## Database schema

Database: `allergenops`, schema version: `1`.

| Object store | Key | Indexes |
|---|---|---|
| `ingredientRevisions` | `id` | `ingredientId`, `status`, unique `[ingredientId, version]` |
| `recipeRevisions` | `id` | `recipeId`, `status`, unique `[recipeId, version]` |
| `auditEvents` | `id` | `revisionId`, `type`, `occurredAt` |
| `metadata` | `key` | — |

Schema changes must increment the database version and use additive, deterministic `onupgradeneeded` migrations. Never delete or rewrite user records as an implicit migration side effect.

## Repositories

- Repositories validate records with the existing Zod domain schemas before writes.
- Ingredient and recipe revisions are queried by stable aggregate ID or exact revision ID.
- Review persistence writes the resulting revision and its audit event in one read-write transaction. Either both commit or neither does.
- Audit events use `add`, not `put`, so duplicate event IDs fail instead of overwriting history.
- Direct `save` methods are low-level persistence primitives. Application use-cases must pair meaningful state transitions with an audit event.

## Operational constraints

- IndexedDB is device-local and browser-origin scoped. Clearing site data, browser profile loss, device failure, or user/device access can destroy or alter records.
- IndexedDB is not encryption, a secure vault, tamper-proof audit storage, or a backup service.
- The application must offer explicit export/backup and restore validation before commercial release.
- Do not store customer medical information or identify individual allergy sufferers.
- Handle quota errors, blocked upgrades, unavailable storage, and transaction aborts at the application boundary.
- Keep transactions short; never await network calls or unrelated asynchronous work inside an IndexedDB transaction.
- Do not store secrets or license private keys in this database.
