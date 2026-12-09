# Development

Requirements: Node.js 20.19+ or 22.12+, pnpm 10.34.9, Git. Use the same pnpm version as CI to keep frozen-lockfile installs and dependency build-script policy consistent.

```bash
corepack pnpm@10.34.9 install --frozen-lockfile
corepack pnpm@10.34.9 dev
corepack pnpm@10.34.9 run typecheck
corepack pnpm@10.34.9 test
corepack pnpm@10.34.9 run test:watch
corepack pnpm@10.34.9 run build
corepack pnpm@10.34.9 preview
```

Domain modules must not import React, Vite, Dexie or browser globals. Keep calculations pure. Add tests for every change to allergen aggregation, dependency traversal and state transitions. Run typecheck, tests and build before merging. Avoid dependencies without a concrete use case.

No environment variables are needed for this foundation. Never put secrets in `VITE_*` variables: Vite exposes them to browser code.
