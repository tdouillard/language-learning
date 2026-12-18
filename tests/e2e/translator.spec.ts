import { expect, test } from "@playwright/test";
import { goTo, openDemo } from "./helpers";

/* The model download is never allowed to happen: every request leaving localhost is aborted and recorded. */
test.describe("translator consent and error state (no real model download)", () => {
  test("asks for consent with the size first, downloads nothing on cancel, and shows an error when the download fails", async ({ page }) => {
    const external: string[] = [];
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => { external.push(route.request().url()); return route.abort("blockedbyclient"); });
    await openDemo(page);
    await goTo(page, /translator/i);
    const translate = page.getByRole("button", { name: "Translate" });
    await expect(translate).toBeDisabled(); // nothing typed yet
    await page.getByLabel("Text to translate").fill("Good morning");
    await expect(translate).toBeEnabled();

    await translate.click();
    const dialog = page.getByRole("alertdialog", { name: "Download translation model" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/about \d+ MB/);
    await expect(dialog.getByRole("button", { name: "Download and translate" })).toBeVisible();

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("learnings.translator.consent"))).toBeNull();
    expect(external, "nothing is requested before consent").toEqual([]);

    await translate.click();
    await dialog.getByRole("button", { name: "Download and translate" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "The translation failed" })).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => localStorage.getItem("learnings.translator.consent"))).toBe("1");
    await expect(translate).toBeEnabled(); // can retry
    expect(external.every((u) => /huggingface|hf\.co|jsdelivr|unpkg/.test(u)), `unexpected hosts: ${external.join(", ")}`).toBe(true);
  });
});
