import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { goTo, openDemo } from "./helpers";

/* Real touch input (Pixel 7 profile: hasTouch + phone viewport): free-play a few games through the Play page,
   with taps and CDP touch swipes sweeping over the canvas until the result card appears. Runs in the "phone" project only. */
const GAMES = [
  { id: "order-up", title: "Order Up" },
  { id: "speech-bubble", title: "Speech Bubble" },
  { id: "panel-shuffle", title: "Panel Shuffle" },
  { id: "spice-rack", title: "Spice Rack" },
  { id: "chop-chop", title: "Chop Chop" },
];
const COUNTDOWN_MS = 3500;
const MAX_PLAY_MS = 100_000;
const TEST_TIMEOUT_MS = 150_000;
const SWEEP_COLS = [0.15, 0.35, 0.5, 0.65, 0.85];
const SWEEP_ROWS = [0.3, 0.45, 0.6, 0.75, 0.9];
const SWIPE_STEPS = 6;
const IGNORED = [/Download the React DevTools/i, /favicon/i];

async function swipe(cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= SWIPE_STEPS; i++) {
    const f = i / SWIPE_STEPS;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

for (const game of GAMES) {
  test(`touch: ${game.id} is playable by tap and swipe until the result`, async ({ page, context }, info) => {
    test.skip(info.project.name !== "phone", "touch input: phone project only");
    test.setTimeout(TEST_TIMEOUT_MS);
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error" && !IGNORED.some((r) => r.test(m.text()))) problems.push(`console: ${m.text()}`); });
    await openDemo(page);
    expect(await page.evaluate(() => navigator.maxTouchPoints)).toBeGreaterThan(0);
    await goTo(page, "Play");
    const start = page.locator("main").getByRole("button", { name: game.title, exact: true });
    test.skip((await start.count()) === 0, `${game.id} is not offered by the demo content`);
    await start.tap();
    await page.getByRole("button", { name: "Let's go" }).tap(); // intro card, first play
    const canvas = page.locator(".game-host canvas");
    await expect(canvas).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(COUNTDOWN_MS);
    const cdp = await context.newCDPSession(page);
    const result = page.locator("#play-result");
    const end = Date.now() + MAX_PLAY_MS;
    while (Date.now() < end && !(await result.isVisible())) {
      if ((await canvas.count()) === 0) { await page.waitForTimeout(200); continue; }
      const box = await canvas.boundingBox({ timeout: 2000 }).catch(() => null);
      if (!box) continue;
      const at = (fx: number, fy: number) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
      for (const fy of SWEEP_ROWS) {
        for (const fx of SWEEP_COLS) {
          if (await result.isVisible()) break;
          await page.touchscreen.tap(at(fx, fy).x, at(fx, fy).y).catch(() => { /* the game just ended */ });
        }
      }
      // Swipes: down the middle (items falling into bins) and across, as the slice gesture does.
      await swipe(cdp, at(0.5, 0.1), at(0.5, 0.9));
      await swipe(cdp, at(0.1, 0.5), at(0.9, 0.5));
      await swipe(cdp, at(0.2, 0.2), at(0.2, 0.8));
      await swipe(cdp, at(0.8, 0.2), at(0.8, 0.8));
    }
    await expect(result, "result card reached").toBeVisible({ timeout: 5000 });
    expect(problems).toEqual([]);
  });
}

test.describe("touch: layout", () => {
  test("the pause button is a real touch target and reaches a paused state", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "touch input: phone project only");
    await openDemo(page);
    await goTo(page, "Play");
    await page.locator("main").getByRole("button", { name: "Order Up", exact: true }).tap();
    const go = page.getByRole("button", { name: "Let's go" });
    if (await go.isVisible()) await go.tap();
    const pause = page.getByRole("button", { name: /pause/i });
    await expect(pause).toBeVisible({ timeout: 30_000 });
    const box = await pause.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await pause.tap();
    await expect(page.getByRole("button", { name: /resume/i })).toBeVisible();
  });
});

export type { Page };
