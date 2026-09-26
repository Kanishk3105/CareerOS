import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };

// The dev server proxies the API so the browser only ever talks to one
// origin: no CORS surface and no need for credentials to cross origins
// (ARCH-007 §94). Point API_TARGET elsewhere to use a different backend.
const apiTarget = process.env.API_TARGET ?? "http://localhost:4000";

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    port: 5173,
    proxy: {
      "/api": { target: apiTarget, changeOrigin: false },
      "/health": { target: apiTarget, changeOrigin: false },
    },
  },
  build: {
    target: "es2022",
    sourcemap: true,
    // three.js reaches the bundle only through the lazy import()s of the two
    // scenes, so it lands in an async chunk that auth and navigation never
    // wait for (ARCH-002 §39). No manual chunking: forcing three into a named
    // chunk also drags React into it and makes the entry depend on it.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
