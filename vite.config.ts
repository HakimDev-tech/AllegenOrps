import { createHash } from "node:crypto";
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
      const fingerprintInput = Object.keys(bundle)
        .sort()
        .map(fileName => {
          const output = bundle[fileName];
          const content = output.type === "chunk"
            ? output.code
            : typeof output.source === "string"
              ? output.source
              : Array.from(output.source).join(",");
          return `${fileName}:${content}`;
        })
        .join("\n");
      const buildFingerprint = createHash("sha256")
        .update(fingerprintInput)
        .digest("hex");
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
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("/index.html", response.clone());
          } catch (error) {
            console.warn("AllergenOps could not refresh the cached app shell.", error);
          }
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match("/index.html")) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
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
      this.emitFile({ type: "asset", fileName: "sw.js", source: worker.trimStart() });
    }
  };
}

export default defineConfig({
  plugins: [react(), offlineAppShell()],
  test: { environment: "node", include: ["tests/**/*.test.ts"] }
});
