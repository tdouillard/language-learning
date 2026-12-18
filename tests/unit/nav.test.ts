import { describe, expect, it } from "vitest";
import { navItemsFor } from "../../src/components/navItems";
import { isCurrent } from "../../src/components/Shell";
import { UI_LANGS, resolveLang, t } from "../../src/i18n";
import { NAV_ITEMS } from "../../src/components/navItems";

describe("navigation by role", () => {
  it("shows six items to a member, in order, without Admin", () => {
    expect(navItemsFor("member").map((i) => i.id)).toEqual([
      "play", "progress", "test", "translator", "community", "settings",
    ]);
  });
  it("adds Admin last for the admin role only", () => {
    const ids = navItemsFor("admin").map((i) => i.id);
    expect(ids).toHaveLength(7);
    expect(ids.at(-1)).toBe("admin");
    expect(navItemsFor("").some((i) => i.id === "admin")).toBe(false);
  });
  it("marks Play current on / only", () => {
    const [play, progress] = NAV_ITEMS;
    expect(isCurrent(play, "/")).toBe(true);
    expect(isCurrent(play, "/progress")).toBe(false);
    expect(isCurrent(progress, "/progress/de")).toBe(true);
  });
});

describe("ui strings", () => {
  it("has every nav label in every language", () => {
    for (const lang of UI_LANGS) {
      for (const item of NAV_ITEMS) expect(t(item.labelKey, lang)).not.toBe(item.labelKey);
    }
  });
  it("falls back to English for an unknown language", () => {
    expect(resolveLang("xx")).toBe("en");
    expect(t("nav.play", resolveLang("xx"))).toBe("Play");
  });
});
