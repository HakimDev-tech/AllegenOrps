# Local security model

## A. Encryption at rest

The persistent `allergenops` IndexedDB database stores:
- local operator account records (PBKDF2 password verifiers and AES-GCM-wrapped vault keys);
- one encrypted workspace snapshot in `workspaceVault`;
- non-sensitive schema metadata.

Ingredient revisions, recipe revisions, cross-contact records, audit events, audit-chain entries and workspace metadata are serialized into a single snapshot and encrypted with AES-256-GCM. Every snapshot uses a fresh random 96-bit IV and authenticated additional data bound to the workspace record identifier.

The first administrator provisions a random 256-bit vault key. Each operator password wraps that key using PBKDF2-HMAC-SHA-256 with 310,000 iterations and AES-256-GCM. Password verifiers use a separate random salt and the same PBKDF2 work factor. Passwords are never stored.

After authentication, the vault key is held in application memory. The snapshot is decrypted into an isolated in-memory IndexedDB factory supplied by `fake-indexeddb`. This runtime database is not backed by browser persistent storage. Each committed write transaction waits for a serialized encrypted snapshot flush before the repository reports success. A Web Locks exclusive lock prevents concurrent writable tabs.

Locking flushes pending writes, closes the in-memory database and clears the key from the keyring. Page exit attempts the same. A browser crash can discard in-memory changes that had not completed their encrypted flush; successful repository writes wait for that flush.

## B. Operator identity and authorization

Each operator has:
- a stable random operator ID;
- a normalized unique username and display name;
- an individual password verifier;
- a password-wrapped copy of the workspace key;
- a local role: `ADMIN`, `REVIEWER` or `OPERATOR`;
- enabled/disabled state and last-login timestamp.

The first account is an administrator. Only an active administrator can create or disable accounts. The last enabled administrator cannot be disabled, and an administrator cannot disable their own current account.

Review decisions and cross-contact activation/retirement require `ADMIN` or `REVIEWER`. Business creation and editing are attributed to the current authenticated operator ID instead of a fixed placeholder.

These accounts are local to one browser profile and origin. They are not a remote identity provider, do not synchronize between devices and do not establish legal identity. Client-side authorization can be bypassed by a person who controls the application source or the unlocked browser runtime.

## C. Audit integrity

Every audit event is paired with an HMAC-SHA-256 chain entry. The HMAC key is derived from the unlocked workspace key. The event, chain entry and chain-head update are committed in the same IndexedDB transaction as the corresponding business change.

The chain records:
- monotonically assigned sequence;
- event ID;
- previous chain hash;
- canonical event payload;
- HMAC-SHA-256 authentication tag;
- recording timestamp.

Concurrent writes that prepared against a stale chain head abort rather than creating a fork. On unlock, AllergenOps verifies event-to-chain correspondence, event content, sequence linkage and stored head. A failed verification blocks operational access.

Legacy audit events are chained once during the first authenticated migration. Workspace restore rebuilds the chain under the currently unlocked vault key. The chain is not a trusted external timestamp, independent witness or legal non-repudiation mechanism. An attacker who obtains the unlocked vault key can rewrite the snapshot and recompute the chain.

## Recovery and operational requirements

- Losing all operator passwords makes the workspace unrecoverable. There is no password reset escrow or hidden recovery key.
- Encrypted workspace backups use a separate user-selected passphrase and must be stored outside the browser profile.
- Operator accounts are not included in workspace backups; restoring a workspace does not replace the local access-control database.
- Use HTTPS (or localhost in development), a current browser with Web Crypto and Web Locks support, a dedicated OS account, full-disk encryption and controlled browser-profile access.
- Do not treat local accounts or audit history as independent proof of identity or legal evidence.
