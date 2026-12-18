# Browser integration validation

The CI browser suite runs the production Vite build in Chromium and exercises browser-only security boundaries that unit tests cannot model faithfully.

It verifies:
- First-administrator setup and encrypted workspace initialization.
- The persistent IndexedDB workspace vault contains an authenticated-encryption envelope.
- Business-record stores remain empty in persistent IndexedDB after unlock; working records are held in the volatile in-memory database.
- A second tab in the same browser profile cannot acquire the exclusive Web Lock while the first tab is unlocked.
- The first tab explicit lock completes before the second tab can unlock and become the writable session.
- A business record whose save was acknowledged remains available after a hard page reload and a fresh sign-in.
- Markup-shaped user input is rendered as literal text, not interpreted as an HTML element.
- The Backup & restore screen exposes browser storage estimates and a user-initiated persistent-storage request.
- A full encrypted backup export, passphrase-protected restore, and replacement of a later workspace revision in Chromium.
- Restored business records remain absent from persistent plaintext IndexedDB stores.

The suite does not simulate physical disk failure, forcibly terminate the browser process during an in-flight IndexedDB transaction, or exhaust a browser real storage quota. Quota normalization and transaction failure handling remain covered by deterministic unit tests. Real quota exhaustion is browser/vendor-dependent and is not a safe or reproducible CI test.

Local execution after installing the browser test dependency and Chromium:

    npm install --no-save --package-lock=false @playwright/test@1.58.2
    npx playwright install chromium
    pnpm run build
    npx playwright test

The clean-profile installation, customer-origin setup, backup custody and recovery sign-off procedure is documented in [OPERATIONS_RUNBOOK.md](OPERATIONS_RUNBOOK.md). The release CI artifact includes this runbook and a SHA-256 checksum alongside the compressed archive.
