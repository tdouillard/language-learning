import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { fileURLToPath } from "url";
import { hubAssets } from "./hubAssets";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_HUB_URL = "https://hub.tdouillard.fr/";

// Served at the root of its custom domain (learnings.tdouillard.fr).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ROOT, ["LEARNINGS_", "HUB_", "SUPABASE_"]);
  const values = {
    supabaseUrl: env.SUPABASE_URL ?? "",
    supabaseKey: env.SUPABASE_PUBLISHABLE_KEY ?? "",
    oauthClientId: env.LEARNINGS_OAUTH_CLIENT_ID ?? "",
    hubUrl: env.HUB_URL || DEFAULT_HUB_URL,
  };
  return {
    base: "/",
    define: {
      __SUPABASE_URL__: JSON.stringify(values.supabaseUrl),
      __SUPABASE_KEY__: JSON.stringify(values.supabaseKey),
      __OAUTH_CLIENT_ID__: JSON.stringify(values.oauthClientId),
      __HUB_URL__: JSON.stringify(values.hubUrl),
    },
    plugins: [
      react(),
      hubAssets(values),
      {
        // Dev server only: Vite injects CSS as inline <style>, which the strict production CSP blocks.
        name: "dev-csp-inline-style",
        transformIndexHtml: {
          order: "post",
          handler: (html, ctx) => (ctx.server ? html.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'") : html),
        },
      },
    ],
    resolve: { alias: { "@": path.resolve(ROOT, "src") } },
    build: {
      rollupOptions: {
        output: {
          // Stable vendor chunks: cache well and keep the entry small. Pixi stays out of the entry (games load it on demand).
          manualChunks(id: string) {
            // Vite's dynamic-import helper must not land in the pixi chunk, or the entry would load pixi at once.
            if (id.includes("vite/preload-helper") || id.includes("vite/modulepreload-polyfill")) return "react";
            if (!id.includes("node_modules")) return undefined;
            if (id.includes("/pixi.js/") || id.includes("/@pixi/")) return "pixi";
            if (id.includes("/react-dom/") || id.includes("/react/") || id.includes("/react-router/") || id.includes("/scheduler/")) return "react";
            if (id.includes("/@supabase/") || id.includes("/@tanstack/")) return "data";
            if (id.includes("/zod/")) return "zod";
            return undefined;
          },
        },
      },
    },
    server: { port: 5173 },
    test: {
      environment: "jsdom",
      include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
      // Coverage instrumentation slows the React page tests; the 5 s default timed out on loaded machines.
      testTimeout: 15_000,
      coverage: {
        provider: "v8",
        reporter: ["text-summary", "lcov"],
        include: ["src/**", "tools/**"],
      },
    },
  };
});
