# Local security model

## A. Encryption at rest

The persistent `allergenops` IndexedDB database stores local operator records, one encrypted workspace snapshot and non-sensitive schema metadata. Business records, audit events, audit-chain entries and workspace metadata are encrypted together with AES-256-GCM using a fresh random 96-bit IV and record-bound authenticated additional data.

The first administrator provisions a random 256-bit vault key. Each operator password wraps that key using PBKDF2-HMAC-SHA-256 with 310,000 iterations and AES-256-GCM. Password verifiers use a separate random salt and the same PBKDF2 work factor. Passwords are never stored.

After authentication, the key is held in application memory. The snapshot is decrypted into an isolated in-memory IndexedDB instance. Each successful repository write waits for its serialized encrypted snapshot flush. Web Locks prevents concurrent writable tabs. Explicit locking closes write admission, drains registered read-write transactions and their encrypted snapshot commits, then closes the in-memory database, clears the key and releases the cross-tab lock. If persistence fails, write admission is reopened and the session remains available for recovery. Page-exit flushing is best-effort only; browser termination may interrupt asynchronous work. The app should flush on transition to hidden, and successful repository writes wait for persistence.

## B. Operator identity and authorization

Each operator has a stable ID, normalized username, display name, individual password verifier, password-wrapped vault key, local role and enabled state. The first account is an administrator. Only an active administrator can create or disable accounts. The last enabled administrator cannot be disabled, and an administrator cannot disable their own current account. Account creation and disablement re-read the acting administrator from the operator store inside the same read-write transaction that performs the mutation; a stale, missing, disabled or demoted administrator record aborts the write. The last-administrator check is also performed in that transaction. Authentication re-reads the account in a write transaction after password verification and refuses to establish a session if the account was disabled or its credential envelope changed during verification.

Review decisions and cross-contact activation/retirement require ADMIN or REVIEWER. Business changes are attributed to the authenticated local operator ID. These accounts are local to one browser profile and origin; they are not a remote identity provider and do not establish legal identity. Client-side authorization can be bypassed by someone controlling the application source or unlocked browser runtime.

## C. Audit integrity

New chain entries use a purpose-specific HMAC-SHA-256 key derived from the vault key using HKDF-SHA-256 with an audit-specific salt and info string. The AES vault key is not reused directly as an HMAC key. New version-2 signed envelopes authenticate the domain, key version, sequence, event ID, previous hash, canonical event payload and recording timestamp. Sequence numbers are explicitly assigned before signing. The business mutation, audit event, chain entry and head update are committed in one IndexedDB transaction.

Existing version-1 chains remain verifiable using their legacy derivation. New entries use version 2. On unlock, AllergenOps checks event correspondence, duplicate IDs, canonical payload, sequence continuity, every authenticated envelope field and the stored head. Integrity failure blocks operational access.

Legacy events are chained during the first authenticated migration. Workspace restore rebuilds the chain under the current vault key. This establishes integrity from import onward; it cannot prove that a plaintext backup's prior history was authentic before import. Prefer encrypted backups and retain independent offline copies. The chain is not an external timestamp, independent witness or legal non-repudiation mechanism. An attacker with the unlocked vault key can rewrite the snapshot and recompute the chain.

## Recovery and operational requirements

- Losing all operator passwords makes the workspace unrecoverable; there is no password reset escrow.
- Encrypted workspace backups use a separate passphrase and should be stored outside the browser profile.
- Operator accounts are not included in workspace backups.
- Use HTTPS (or localhost), a current browser with Web Crypto and Web Locks, a dedicated OS account, full-disk encryption and controlled browser-profile access.
- Do not treat local accounts or audit history as independent proof of identity or legal evidence.

## D. Browser execution and trust boundaries

AllergenOps is a client-side application. IndexedDB encryption protects persisted workspace records when the vault is locked, but it cannot protect data while the application is unlocked from code executing with the application's origin privileges. The trusted computing base includes the deployed HTML/JavaScript, browser engine, browser extensions, operating system, device account and anyone with access to the unlocked session.

Ordinary record values are rendered through React text nodes, which escape markup by default. The current application source does not intentionally use `dangerouslySetInnerHTML`, direct `innerHTML` assignment or dynamic code evaluation. A Chromium regression test submits markup-shaped ingredient text and verifies it is displayed literally rather than interpreted as an element. This is a focused regression check, not a complete third-party penetration test or a guarantee against future unsafe sinks.

Local role gates prevent accidental use of review and account-management actions by ordinary operators. They are not a server authorization boundary: a person who can modify the client source, developer tools or unlocked runtime can bypass those checks and can manipulate local browser storage. Do not use this architecture where hostile local administrators or remote attackers require a tamper-proof security boundary.

Storage estimates and persistent-storage grants are browser advisory signals. They do not reserve quota or prevent manual deletion, profile loss, device failure or physical storage exhaustion. A business write is acknowledged only after the IndexedDB transaction and encrypted snapshot commit complete. Page lifecycle flushes remain best-effort.
