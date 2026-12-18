import { defineConfig, devices } from "@playwright/test";

const PORT = 5173;
const HOST = "127.0.0.1";
const BASE_URL = `http://${HOST}:${PORT}`;
const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const CI_RETRIES = 1;

/* e2e runs against the Vite dev server in demo mode (`/?demo=1`, `&role=admin|member`): no sign-in, seeded in-memory data. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? CI_RETRIES : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: BASE_URL, locale: "en-US", trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: DESKTOP_VIEWPORT } },
  ],
  webServer: {
    /* public/content is gitignored build output: generate it first (a fresh CI checkout has none). */
    command: `npm run content:build && npm run dev -- --host ${HOST} --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
