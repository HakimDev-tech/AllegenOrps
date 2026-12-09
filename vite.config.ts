import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { createOfflineServiceWorkerSource } from "./src/infrastructure/offline/service-worker";

function fingerprint(value: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `${value.length.toString(36)}-${(first >>> 0).toString(36)}-${(second >>> 0).toString(36)}`;
}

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
      const buildFingerprint = fingerprint(fingerprintInput);
      const precacheUrls = [
        "/",
        "/index.html",
        "/manifest.webmanifest",
        "/allergenops-icon.svg",
        ...generatedAssets
      ];
      const worker = createOfflineServiceWorkerSource("allergenops-shell-" + buildFingerprint, precacheUrls);
      this.emitFile({ type: "asset", fileName: "sw.js", source: worker });
    }
  };
}

export default defineConfig({
  plugins: [react(), offlineAppShell()],
  test: { environment: "node", include: ["tests/**/*.test.ts"] }
});
