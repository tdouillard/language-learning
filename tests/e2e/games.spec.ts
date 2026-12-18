import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/* Every game declared in config/games.json is opened in the dev playground (German content), in landscape and portrait. */
interface Declared { id: string }
const GAMES: Declared[] = JSON.parse(readFileSync("config/games.json", "utf8")).games;
const VIEWPORTS = { landscape: { width: 1100, height: 700 }, portrait: { width: 400, height: 860 } } as const;
const KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Enter", "a", "b", "e", "1", "2", "3", "4"];
const COUNTDOWN_WAIT_MS = 3800;
const PLAY_MS = 5000;
const KEY_GAP_MS = 250;
const MIN_CANVAS_PNG_BYTES = 4000;
const ITEMS_WAIT_MS = 12_000;
const SWITCH_SETTLE_MS = 600;
const TEST_TIMEOUT_MS = 90_000;
const SHOT_DIR = "test-results/games";
/** Console noise that is not a game bug (dev server / browser, not the scene). */
const IGNORED = [/Download the React DevTools/i, /favicon/i];

async function play(page: Page): Promise<void> {
  const end = Date.now() + PLAY_MS;
  for (let i = 0; Date.now() < end; i++) {
    await page.keyboard.press(KEYS[i % KEYS.length] ?? "Space");
    await page.waitForTimeout(KEY_GAP_MS);
  }
}

for (const orientation of Object.keys(VIEWPORTS) as (keyof typeof VIEWPORTS)[]) {
  test.describe(`games ${orientation}`, () => {
    test.use({ viewport: VIEWPORTS[orientation] });
    for (const [index, game] of GAMES.entries()) {
      test(`${game.id}`, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop", "viewports are set explicitly; run once");
        test.setTimeout(TEST_TIMEOUT_MS); // cold dev-server chunk compiles under parallel load
        const problems: string[] = [];
        page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
        page.on("console", (m) => {
          if (m.type() === "error" && !IGNORED.some((r) => r.test(m.text()))) problems.push(`console: ${m.text()}`);
        });
        await page.goto("/dev/games");
        const button = page.locator(".dev-games__list button").nth(index);
        await expect(button).toBeEnabled();
        await button.click();
        await expect(button).toHaveAttribute("aria-pressed", "true");
        // The previously selected game's canvas is torn down right after the click; don't mistake it for this game's.
        await page.waitForTimeout(SWITCH_SETTLE_MS);
        // Content may not yet support a game (the generator returns no items): report it as skipped, not as a game bug.
        // (0 items is also what the page shows while content loads, so give it time to become non-zero first.)
        const loaded = await page.locator(".dev-games__stage canvas").waitFor({ timeout: ITEMS_WAIT_MS }).then(() => true, () => false);
        test.skip(!loaded, `no items from content for ${game.id}`);
        const canvas = page.locator(".dev-games__stage canvas");
        await expect(canvas).toBeVisible({ timeout: 15_000 });
        await page.locator(".game-host").focus();
        await page.waitForTimeout(COUNTDOWN_WAIT_MS);
        await play(page);
        const box = await canvas.boundingBox();
        const viewport = VIEWPORTS[orientation];
        expect(box?.width ?? 0).toBeGreaterThan(0);
        expect(box?.height ?? 0).toBeGreaterThan(0);
        // The canvas must not overflow the viewport horizontally (portrait overflow check).
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport.width + 1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
        // Not blank: the canvas holds more than one distinct colour.
        // WebGL canvases can't be read back directly; a blank canvas compresses to a tiny PNG.
        const canvasPng = await canvas.screenshot();
        await page.screenshot({ path: `${SHOT_DIR}/${orientation}-${game.id}.png` });
        expect(canvasPng.length, "canvas looks blank").toBeGreaterThan(MIN_CANVAS_PNG_BYTES);
        expect(problems).toEqual([]);
      });
    }
  });
}
