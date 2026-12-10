# Final integration — commercial build

## Source composition

This branch is based on `redesign/visual-identity-ledger`. Its presentation layer and visual identity are retained. The integration selectively ports persistence, backup, security-header and documentation changes from `hardening/commercial-readiness-v1`.

## Integrated technical changes

- IndexedDB write transactions request `durability: "strict"` where supported and fall back to standard read-write transactions when the browser rejects the option.
- Backup export uses AES-256-GCM authenticated encryption with PBKDF2-HMAC-SHA-256 (310,000 iterations), a fresh 16-byte salt and 12-byte IV per export.
- Backup import decrypts encrypted exports and continues to accept compatible historical plaintext backups.
- Persistent workspace data is stored as one AES-256-GCM encrypted snapshot. It is decrypted only into an isolated volatile in-memory IndexedDB instance while an operator is authenticated; each committed write flushes a fresh encrypted snapshot.
- Individual local operator accounts use PBKDF2-HMAC-SHA-256 password verifiers and per-account AES-GCM wrappers for the random workspace key. Review and cross-contact approval actions are role-gated.
- A Web Locks exclusive lock prevents two tabs from writing competing workspace snapshots.
- Every audit event is linked to an HMAC-SHA-256 chain entry in the same business transaction. Startup verifies the complete chain before granting workspace access.
- Backup restore validates the complete payload before replacing stores in one IndexedDB read-write transaction.
- Existing repository write paths and restore request strict transaction durability.
- Browser storage capability diagnostics are available through the persistence layer.
- Vercel response headers include a restrictive Content Security Policy and baseline security headers.

## Explicit security boundaries

- Persistent business records and audit events are encrypted at rest in IndexedDB. Operator account verifiers and wrapped vault keys remain available to the local browser profile.
- Operator accounts provide local application authentication and attribution, not externally verified legal identity. A person controlling the unlocked browser, application source or operating system can bypass client-side controls.
- The HMAC audit chain detects modifications made without the vault key. It is not externally timestamped, independently anchored or legally non-repudiable. An attacker who obtains the unlocked key can recompute the chain.
- Strict IndexedDB durability is a browser-level request, not a guarantee against device failure, eviction or user deletion.
- The browser's persistent-storage grant and quota estimates, where available, do not replace independent backups.

## Compatibility and product boundaries

The England 14-allergen profile, domain model, revision schema and local-first product boundary remain unchanged. No cloud sync, remote identity provider, collaboration, certification, legal advice or consumer label generation is introduced. Local operator accounts do not synchronize between devices.

## Verification

This document records the intended source composition. Build, typecheck, unit and browser checks must be read from the GitHub Actions run associated with the final branch head; this file is not itself a test result.


## Vault recovery

The workspace key is wrapped independently for each operator password. Losing every active operator password makes the local encrypted workspace unrecoverable. Encrypted backups use a separate passphrase and must be retained outside the browser profile. Operator accounts are intentionally excluded from workspace backups.
