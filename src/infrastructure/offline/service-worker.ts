export function createOfflineServiceWorkerSource(
  cacheName: string,
  precacheUrls: readonly string[]
): string {
  return `
const CACHE_PREFIX = "allergenops-shell-";
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify([...new Set(precacheUrls)])};
const STATIC_DESTINATIONS = new Set(["script", "style", "image", "font", "manifest", "worker"]);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      await cache.addAll(PRECACHE_URLS);
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // Only the application entry points belong in the app-shell cache.
    // Public static pages (for example /product/) must not overwrite index.html.
    if (url.pathname !== "/" && url.pathname !== "/index.html") return;

    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          try {
            await cache.put("/index.html", response.clone());
          } catch (error) {
            console.warn("AllergenOps could not refresh the cached app shell.", error);
          }
        }
        return response;
      } catch {
        return (await cache.match("/index.html"))
          || (await cache.match("/"))
          || new Response("AllergenOps is unavailable offline because its app shell is not cached.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
          });
      }
    })());
    return;
  }

  const isStaticAsset = STATIC_DESTINATIONS.has(request.destination)
    || url.pathname === "/manifest.webmanifest"
    || url.pathname === "/allergenops-icon.svg"
    || url.pathname.startsWith("/assets/");
  if (!isStaticAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    let response;
    try {
      response = await fetch(request);
    } catch {
      return new Response("This AllergenOps resource is not available offline.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }

    if (response.ok && response.type === "basic") {
      try {
        await cache.put(request, response.clone());
      } catch (error) {
        console.warn("AllergenOps could not cache a static resource.", error);
      }
    }
    return response;
  })());
});
`;
}
