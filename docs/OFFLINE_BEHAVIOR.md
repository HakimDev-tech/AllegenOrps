# Offline app-shell behavior

## What works offline
- After a successful online visit has installed and activated the service worker, the application shell and generated same-origin static assets are available from Cache Storage.
- Browser navigation falls back to the cached `index.html` when the network is unavailable.
- Workspace records remain in IndexedDB and are read locally by the application.
- No backend, remote API, telemetry or external runtime asset is required by the current workspace.

## First-use requirement
The first visit requires a network connection so the browser can download the application and install the service worker. The service worker controls subsequent page loads after activation; users may need one reload after the first installation.

## Still browser-dependent
- IndexedDB availability, quota, eviction and private browsing behavior.
- CSV and JSON download behavior.
- Browser print dialog and Save as PDF.
- Browser storage clearing, profile loss and device failure.
- Hosting must serve the app and `sw.js` from the same origin over HTTPS (localhost is accepted for development).

## Cache update policy
Each production build emits a service worker with a versioned cache namespace. Installation precaches the generated bundle; activation removes older AllergenOps app-shell caches. The worker does not intercept cross-origin requests or non-GET requests.

## Verification required
Run a production build, serve the `dist` directory from localhost or HTTPS, load the app online, wait for service-worker activation, reload once, then disable the network in browser developer tools and reload. Confirm that the app shell opens and that existing IndexedDB records are still visible. Repeat after publishing an updated build to confirm cache replacement. A unit test using fake IndexedDB cannot establish browser service-worker behavior.
