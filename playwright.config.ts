import { defineConfig, devices } from "@playwright/test";

const PORT = 5173;
const PREVIEW_PORT = 4173;
const HOST = "127.0.0.1";
const BASE_URL = `http://${HOST}:${PORT}`;
const PREVIEW_URL = `http://${HOST}:${PREVIEW_PORT}`;
const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const CI_RETRIES = 1;

/* e2e runs against the Vite dev server in demo mode (`/?demo=1`, `&role=admin|member`): no sign-in, seeded in-memory data.
   The "pwa" project is the exception: it needs the production build (the service worker is registered in production only). */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? CI_RETRIES : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: BASE_URL, locale: "en-US", trace: "retain-on-failure" },
  projects: [
    { name: "phone", testIgnore: /pwa\.spec/, use: { ...devices["Pixel 7"] } },
    { name: "desktop", testIgnore: [/pwa\.spec/, /touch\.spec/], use: { ...devices["Desktop Chrome"], viewport: DESKTOP_VIEWPORT } },
    { name: "pwa", testMatch: /pwa\.spec/, use: { ...devices["Desktop Chrome"], viewport: DESKTOP_VIEWPORT, baseURL: PREVIEW_URL } },
  ],
  webServer: [
    {
      /* public/content is gitignored build output: generate it first (a fresh CI checkout has none). */
      command: `npm run content:build && npm run dev -- --host ${HOST} --port ${PORT} --strictPort`,
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      /* Production build served as-is. `vite build` (not `npm run build`) because typecheck has its own step. */
      command: `npx vite build && npx vite preview --host ${HOST} --port ${PREVIEW_PORT} --strictPort`,
      url: PREVIEW_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
