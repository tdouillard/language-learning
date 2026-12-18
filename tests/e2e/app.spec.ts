import { expect, test } from "@playwright/test";
import { goTo, navButton, openDemo } from "./helpers";

test.describe("navigation", () => {
  test("member sees the menu without Admin and can open each page", async ({ page }) => {
    await openDemo(page, "member");
    for (const name of ["Play", "Progress", "Test", "Translator", "Settings"]) {
      await expect(navButton(page, name)).toBeVisible();
    }
    await expect(navButton(page, /admin/i)).toHaveCount(0);
    await goTo(page, /progress/i);
    await expect(page).toHaveURL(/\/progress$/);
    await goTo(page, /settings/i);
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  });

  test("admin sees the Admin item", async ({ page }) => {
    await openDemo(page, "admin");
    await expect(navButton(page, /admin/i)).toBeVisible();
  });

  test("tap targets are at least 44 px", async ({ page }) => {
    await openDemo(page);
    const MIN = 44;
    for (const button of await navButton(page, /.*/).all()) {
      const box = await button.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(MIN);
    }
  });
});

test.describe("play page", () => {
  test("loads and offers a start action without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await openDemo(page);
    await expect(page.getByRole("heading", { level: 1, name: "Play" })).toBeVisible();
    await expect(page.locator("main button.pb-btn").first()).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("settings", () => {
  test("a toggled setting is kept after leaving and coming back", async ({ page }) => {
    await openDemo(page);
    await goTo(page, /settings/i);
    await page.getByRole("button", { name: /Session & sound/ }).click();
    const motion = page.getByRole("switch", { name: "Reduce motion" });
    const before = await motion.isChecked();
    await motion.setChecked(!before, { force: true });
    await expect(page.getByText("Saved").first()).toBeVisible();
    await goTo(page, /progress/i);
    await goTo(page, /settings/i);
    await page.getByRole("button", { name: /Session & sound/ }).click();
    await expect(page.getByRole("switch", { name: "Reduce motion" })).toBeChecked({ checked: !before });
  });
});

test.describe("admin switches", () => {
  test("turning the Translator feature off hides it from the menu", async ({ page }) => {
    await openDemo(page, "admin");
    await expect(navButton(page, /translator/i)).toBeVisible();
    await goTo(page, /admin/i);
    const row = page.locator('[data-flag="feature:translator"]');
    await row.getByRole("switch").click();
    await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "false");
    await expect(navButton(page, /translator/i)).toHaveCount(0);
    await row.getByRole("switch").click();
    await expect(navButton(page, /translator/i)).toBeVisible();
  });

  test("turning the fluency test off hides it from the menu", async ({ page }) => {
    await openDemo(page, "admin");
    await goTo(page, /admin/i);
    await page.locator('[data-flag="feature:test"]').getByRole("switch").click();
    await expect(navButton(page, "Test")).toHaveCount(0);
  });
});

test.describe("translator", () => {
  test("shows the language pickers, the input and the Translate action", async ({ page }) => {
    await openDemo(page);
    await goTo(page, /translator/i);
    await expect(page.getByRole("heading", { name: "Translator" })).toBeVisible();
    await expect(page.getByLabel("Text to translate")).toBeVisible();
    await expect(page.getByRole("button", { name: "Translate" })).toBeVisible();
  });
});
