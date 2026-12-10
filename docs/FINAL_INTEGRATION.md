# Final integration — commercial build

## Source composition

This branch is based on `redesign/visual-identity-ledger`. Its presentation layer and visual identity are retained. The integration selectively ports persistence, backup, security-header and documentation changes from `hardening/commercial-readiness-v1`.

## Integrated technical changes

- IndexedDB write transactions request `durability: "strict"` where supported and fall back to standard read-write transactions when the browser rejects the option.
- Backup export uses AES-256-GCM authenticated encryption with PBKDF2-HMAC-SHA-256 (310,000 iterations), a fresh 16-byte salt and 12-byte IV per export.
- Backup import decrypts encrypted exports and continues to accept compatible historical plaintext backups.
- Backup restore validates the complete payload before replacing stores in one IndexedDB read-write transaction.
- Existing repository write paths and restore request strict transaction durability.
- Browser storage capability diagnostics are available through the persistence layer.
- Vercel response headers include a restrictive Content Security Policy and baseline security headers.

## Explicit security boundaries

- The live IndexedDB database is **not encrypted at rest**. Backup encryption protects exported files only.
- The current application writes the fixed local actor identifier `local-operator`; it is not authentication or authorization. A local user with browser-profile access can alter local records.
- The audit log is not tamper-proof and is not externally anchored. It must not be represented as non-repudiation evidence.
- Strict IndexedDB durability is a browser-level request, not a guarantee against device failure, eviction or user deletion.
- The browser's persistent-storage grant and quota estimates, where available, do not replace independent backups.

## Compatibility and product boundaries

The England 14-allergen profile, domain model, revision schema and local-first product boundary remain unchanged. No cloud sync, account system, collaboration, certification, legal advice or consumer label generation is introduced.

## Verification

This document records the intended source composition. Build, typecheck, unit and browser checks must be read from the GitHub Actions run associated with the final branch head; this file is not itself a test result.
