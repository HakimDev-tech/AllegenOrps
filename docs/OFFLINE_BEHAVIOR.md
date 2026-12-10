# Offline app-shell behavior

## What works offline
- After a successful online visit has installed and activated the service worker, the application shell and generated same-origin static assets are available from Cache Storage.
- Browser navigation uses a network-first strategy and falls back to the cached `index.html` when the network is unavailable.
- JavaScript, CSS, icons and the web manifest use a cache-first strategy. A missing uncached static resource returns an explicit HTTP 503 response instead of an unhandled rejected fetch promise.
- Workspace records remain in IndexedDB and are read locally by the application.
- The application does not require third-party fonts or remote runtime assets; system font stacks are used.

## First-use requirement
The first visit requires a network connection so the browser can download the application and install the service worker. The initial page may need one reload after the service worker activates before it is controlled by the worker.

Precache installation is atomic from the worker's perspective: if any required app-shell resource fails to cache, the incomplete cache is deleted and installation fails. An existing active worker is not replaced by a failed installation.

## Service-worker update policy
Each production build emits a service worker with a versioned cache namespace. The worker does not call `skipWaiting()` or `clients.claim()`: an updated worker waits until pages controlled by the previous worker are closed before activation. This prevents an update from deleting the previous bundle's cache while an older page is still requesting its hashed JavaScript or CSS files.

After activation, the worker removes older AllergenOps app-shell caches. The registration bypasses the HTTP cache when checking for an updated service-worker script. Users should close all AllergenOps tabs and reopen the application to complete a pending update.

The worker only intercepts same-origin GET navigations and static assets. It does not intercept cross-origin requests or arbitrary application fetch requests.

## Still browser-dependent
- IndexedDB availability, quota, eviction and private browsing behavior.
- CSV and JSON download behavior.
- Browser print dialog and Save as PDF.
- Browser storage clearing, profile loss and device failure.
- Hosting must serve the app and `sw.js` from the same origin over HTTPS (localhost is accepted for development).

## Verification required
Run a production build, serve the `dist` directory from localhost or HTTPS, load the app online, wait for service-worker activation, reload, then disable the network in browser developer tools and reload. Confirm that the app shell opens and that existing IndexedDB records are still visible.

To verify an update, keep one tab open on the previous build, publish and visit the new build in a separate tab, and confirm that the new worker remains waiting while the old controlled tab is open. Close the old tab, wait for activation, reopen the app, and confirm that the new bundle loads. A unit test using fake IndexedDB cannot establish browser service-worker behavior.
