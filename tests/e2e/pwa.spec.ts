import { expect, test, type Page } from "@playwright/test";

/* Runs against the production build served by `vite preview` (project "pwa"): the service worker is registered in production only. */
const SW_READY_MS = 20_000;
const CACHE_PREFIX = "learnings-shell-";

async function ready(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("#root")).not.toBeEmpty();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // The page that registered the worker is not controlled until the next load.
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: SW_READY_MS }).toBe(true);
}

const cachedUrls = (page: Page) =>
  page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.push(new URL(r.url).pathname);
    return out;
  });

test.describe("service worker (production build)", () => {
  test("registers and caches the app shell", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload(); // now controlled: assets are cached as they load
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await expect(page.locator("#root")).not.toBeEmpty();
    await expect.poll(() => cachedUrls(page).then((u) => u.filter((x) => x.startsWith("/assets/")).length), { timeout: SW_READY_MS }).toBeGreaterThan(0);
    const cached = await cachedUrls(page);
    expect(cached).toContain("/");
    expect(cached).toContain("/manifest.webmanifest");
    expect(cached.some((u) => u.startsWith("/assets/") && u.endsWith(".js"))).toBe(true);
  });

  test("the shell reloads offline", async ({ page, context }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect(page.locator("#root")).not.toBeEmpty();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("#root")).not.toBeEmpty();
    expect(await page.title()).not.toBe("");
    await context.setOffline(false);
  });

  test("a first visit followed straight away by going offline still loads the shell", async ({ page, context }) => {
    await ready(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("#root")).not.toBeEmpty();
    await context.setOffline(false);
  });

  test("config.js, /auth/ and cross-origin requests are never cached", async ({ page }) => {
    await ready(page);
    await page.evaluate(async () => {
      await fetch("/config.js").catch(() => null);
      await fetch("/auth/callback.html").catch(() => null);
      await fetch("https://example.invalid/x").catch(() => null);
    });
    const urls = await cachedUrls(page);
    expect(urls.filter((u) => u === "/config.js" || u.startsWith("/auth/"))).toEqual([]);
    const origins = await page.evaluate(async () => {
      const out: string[] = [];
      for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.push(new URL(r.url).origin);
      return [...new Set(out)];
    });
    expect(origins).toEqual([new URL(page.url()).origin]);
  });

  test("a freshly installed worker drops caches of other versions", async ({ page }) => {
    // Browser-initiated sw.js update fetches can't be intercepted, so simulate "old version left behind, new worker installs".
    await ready(page);
    const [current] = await page.evaluate(() => caches.keys());
    expect(current).toContain(CACHE_PREFIX);
    await page.evaluate(async () => {
      await (await caches.open("learnings-shell-v0-old")).put("/old", new Response("stale"));
      for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    });
    await page.reload(); // registers again: install + activate
    await expect.poll(() => page.evaluate(() => caches.keys()), { timeout: SW_READY_MS }).toEqual([current]);
  });

  test("the cache name is versioned so a bump replaces the old shell", async ({ request }) => {
    const sw = await (await request.get("/sw.js")).text();
    expect(sw).toMatch(new RegExp(`const CACHE = "${CACHE_PREFIX}v\\d+"`));
    expect(sw).toContain("keys.filter((k) => k !== CACHE)");
  });
});
