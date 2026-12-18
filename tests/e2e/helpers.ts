import { expect, type Page } from "@playwright/test";

/** Open the signed-in app in dev demo mode (seeded in-memory repo, no sign-in). Resolves when the nav is shown. */
export async function openDemo(page: Page, role: "admin" | "member" = "member"): Promise<void> {
  await page.goto(`/?demo=1&role=${role}`);
  await expect(page.locator("nav.pb-nav")).toBeVisible();
}

/** The app nav buttons (the nav is a tab bar on phones and a side menu from 1024 px: same elements). */
export const navButton = (page: Page, name: string | RegExp) =>
  page.locator("nav.pb-nav").getByRole("button", { name });

/** Client-side navigation (the demo repo is in memory, so a full reload would reseed it). */
export async function goTo(page: Page, name: string | RegExp): Promise<void> {
  await navButton(page, name).click();
}
