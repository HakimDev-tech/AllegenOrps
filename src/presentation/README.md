# Presentation layer

The presentation layer is a React adapter over the application and persistence boundaries.

## Current increment
- Responsive workspace shell and hash-based navigation.
- Read-only overview, current ingredient list, current recipe list and review queue.
- Reads use repository query methods; persisted values are validated by the persistence adapter.
- This increment does not mutate records, approve data, or create audit events.

## Dependency rules
- Components may import domain types for display and application use cases for user actions.
- Components must not call domain transition functions directly.
- Components must not write to IndexedDB directly.
- The composition root (src/main.tsx) opens IndexedDB and supplies the database connection.
- Repository instances are used here for read queries only. Later command handlers must invoke application use cases and preserve atomic revision-plus-audit writes.

## Interaction and safety
- Review states are displayed, never inferred.
- Missing assertion coverage is shown as a count, not interpreted as allergen absence.
- The interface is not a compliance certificate or medical decision tool.
- Consequential actions require explicit operator intent and clear confirmation.
