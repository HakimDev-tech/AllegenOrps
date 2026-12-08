import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";

function offlineAppShell(): Plugin {
  return {
    name: "allergenops-offline-app-shell",
    apply: "build" as const,
    generateBundle(_options, bundle) {
      const generatedAssets = Object.keys(bundle)
        .filter(fileName => fileName !== "sw.js")
        .map(fileName => `/${fileName}`);
      const buildFingerprint = Object.keys(bundle).sort().join("|");
      const precacheUrls = [
        "/",
        "/index.html",
        "/manifest.webmanifest",
        "/allergenops-icon.svg",
        ...generatedAssets
      ];
      const worker = `
const CACHE_PREFIX = "allergenops-shell-";
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(buildFingerprint)};
const PRECACHE_URLS = ${JSON.stringify([...new Set(precacheUrls)])};

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then(cache => cache.put("/index.html", copy));
          }
          return response;
        })
        .catch(async () => (await caches.match("/index.html")) || Response.error())
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          void caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
`;
      this.emitFile({ type: "asset", fileName: "sw.js", source: worker.trimStart() });
    }
  };
}

export default defineConfig({
  plugins: [react(), offlineAppShell()],
  test: { environment: "node", include: ["tests/**/*.test.ts"] }
});
