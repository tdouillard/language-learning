import { expect, test, type Page } from "@playwright/test";
import { goTo, openDemo } from "./helpers";

const ORDER_UP = "Order Up";
const MAX_QUESTIONS = 80;

const orderUpButton = (page: Page) => page.locator("main").getByRole("button", { name: ORDER_UP, exact: true });
const letsGo = (page: Page) => page.getByRole("button", { name: "Let's go" });

test.describe("how-to-play intro card", () => {
  test("shows once per game, is skippable, and is not shown again", async ({ page }) => {
    test.setTimeout(120_000);
    await openDemo(page);
    await goTo(page, "Play");
    await orderUpButton(page).click();
    const card = page.getByRole("region", { name: ORDER_UP });
    await expect(card).toBeVisible();
    await expect(card).toContainText("Game 1 of 1");
    await expect(card).toContainText("Listen to the customer and serve the dish they asked for.");
    await expect(card.getByRole("button")).toHaveCount(1); // one primary action: skip = start
    await letsGo(page).click();
    await expect(page.locator(".game-host canvas")).toBeVisible({ timeout: 30_000 });
    await expect(letsGo(page)).toHaveCount(0);

    // Leave and start the same game again (the in-memory demo repo must not reload: navigate client-side).
    await goTo(page, "Progress");
    await goTo(page, "Play");
    await orderUpButton(page).click();
    await expect(page.locator(".game-host canvas")).toBeVisible({ timeout: 30_000 });
    await expect(letsGo(page)).toHaveCount(0);

    // A different game still gets its own card.
    await goTo(page, "Progress");
    await goTo(page, "Play");
    await page.locator("main").getByRole("button", { name: "Recipe Steps", exact: true }).click();
    await expect(page.getByRole("region", { name: "Recipe Steps" })).toBeVisible();
  });

  test("honours reduced motion (the demo shows its end frame, no animation)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openDemo(page);
    await goTo(page, "Play");
    await orderUpButton(page).click();
    await expect(letsGo(page)).toBeVisible();
    for (const part of ["tile", "check"]) {
      const name = await page.locator(`.intro-demo__${part}`).evaluate((el) => getComputedStyle(el).animationName);
      expect(name, `${part} animation`).toBe("none");
    }
    await expect(page.locator(".intro-demo__check")).toHaveCSS("opacity", "1");
  });

  test("animates when motion is allowed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openDemo(page);
    await goTo(page, "Play");
    await orderUpButton(page).click();
    expect(await page.locator(".intro-demo__tile").evaluate((el) => getComputedStyle(el).animationName)).not.toBe("none");
  });
});

/** In-page: the question on screen is stored by the test page; look its correct option up in the same bank the app builds. */
async function correctIndex(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const w = window as unknown as { __bank?: { questions: { id: string; answer: number }[] } };
    type Mod = Record<string, (...a: unknown[]) => unknown>;
    const load = (path: string) => import(/* @vite-ignore */ path) as Promise<Mod>;
    if (!w.__bank) {
      const { createContentLoader } = await load("/src/content/loader.ts");
      const { createContext } = await load("/src/content/generators/index.ts");
      const { buildFluencyBank } = await load("/src/content/generators/fluency-bank.ts");
      const { seededRng } = await load("/src/learning/rng.ts");
      const loader = createContentLoader() as Record<string, (...a: unknown[]) => Promise<unknown>>;
      const [concepts, target, source] = await Promise.all([loader.concepts(), loader.language("de"), loader.language("en")]);
      w.__bank = buildFluencyBank(createContext(target, source, concepts, seededRng(1))) as NonNullable<typeof w.__bank>;
    }
    const bank = w.__bank;
    const key = Object.keys(localStorage).find((k) => k.startsWith("learnings.fluency."));
    const id = key ? (JSON.parse(localStorage.getItem(key) ?? "{}") as { currentId?: string }).currentId : undefined;
    const q = bank.questions.find((x) => x.id === id);
    if (!q) throw new Error(`question ${id} not in the bank`);
    return q.answer;
  });
}

test.describe("placement card after the first fluency test", () => {
  test("is offered after the first test and can be skipped", async ({ page }) => {
    test.setTimeout(180_000);
    await openDemo(page);
    await goTo(page, "Test");
    await page.getByRole("button", { name: "Start the test" }).click();
    for (let i = 0; i < MAX_QUESTIONS; i++) {
      const options = page.getByRole("radio");
      if (!(await options.first().isVisible())) break;
      await options.nth(await correctIndex(page)).click();
      await page.locator(".test-next").click();
    }
    await expect(page.getByRole("heading", { name: "Skip what you already know?" })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("main")).toContainText(/Your level looks like [A-C]\d/);
    await expect(page.getByRole("button", { name: "Mark them as mastered" })).toBeVisible();
    await page.getByRole("button", { name: "No, keep all lessons" }).click();
    await expect(page.getByRole("heading", { name: "Skip what you already know?" })).toHaveCount(0);
  });
});
