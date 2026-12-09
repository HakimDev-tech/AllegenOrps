import { describe, expect, it } from "vitest";
import { createOfflineServiceWorkerSource } from "../../src/infrastructure/offline/service-worker";

describe("offline app-shell service worker source", () => {
  const source = createOfflineServiceWorkerSource("allergenops-shell-test", [
    "/",
    "/index.html",
    "/assets/app.js",
    "/assets/app.css"
  ]);

  it("generates valid JavaScript", () => {
    expect(() => new Function(source)).not.toThrow();
  });

  it("does not force-activate an update over pages using the previous bundle", () => {
    expect(source).not.toContain("skipWaiting");
    expect(source).not.toContain("clients.claim");
  });

  it("removes a partially populated cache when precaching fails", () => {
    expect(source).toContain("await cache.addAll(PRECACHE_URLS)");
    expect(source).toContain("await caches.delete(CACHE_NAME)");
    expect(source).toContain("throw error");
  });

  it("does not intercept static marketing-page navigations or overwrite the app shell", () => {
    const navigationGuard = 'if (url.pathname !== "/" && url.pathname !== "/index.html") return;';
    expect(source).toContain(navigationGuard);
    expect(source.indexOf(navigationGuard)).toBeLessThan(source.indexOf("event.respondWith((async () => {"));
  });

  it("uses the cached app shell when a navigation request cannot reach the network", () => {
    expect(source).toContain('cache.match("/index.html")');
    expect(source).toContain('cache.match("/")');
    expect(source).toContain("status: 503");
  });

  it("uses cache-first for static assets and does not intercept cross-origin or non-GET requests", () => {
    expect(source).toContain("if (request.method !== \"GET\") return");
    expect(source).toContain("if (url.origin !== self.location.origin) return");
    expect(source).toContain("if (cached) return cached");
    expect(source).toContain('url.pathname.startsWith("/assets/")');
    expect(source).toContain("This AllergenOps resource is not available offline.");
  });

  it("does not cache arbitrary same-origin fetch requests", () => {
    expect(source).toContain("if (!isStaticAsset) return");
  });
});
