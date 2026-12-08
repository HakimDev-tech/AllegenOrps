# Development

Requirements: Node.js 20.19+ or 22.12+, npm 10+, Git.

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run test:watch
npm run build
npm run preview
```

Domain modules must not import React, Vite, Dexie or browser globals. Keep calculations pure. Add tests for every change to allergen aggregation, dependency traversal and state transitions. Run typecheck, tests and build before merging. Avoid dependencies without a concrete use case.

No environment variables are needed for this foundation. Never put secrets in `VITE_*` variables: Vite exposes them to browser code.
