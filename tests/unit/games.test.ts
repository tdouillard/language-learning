import { describe, expect, it } from "vitest";
import { THEMES } from "../../src/games/config";
import {
  GAMES, MAX_DURATION_SEC, MIN_DURATION_SEC, gamesByTheme, getGameMeta, implementedGameIds, isImplemented, loadGame,
} from "../../src/games/registry";
import { MECHANIC_IDS, THEME_IDS } from "../../src/games/types";

describe("game registry", () => {
  it("declares exactly 20 games with unique ids", () => {
    expect(GAMES).toHaveLength(20);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(20);
  });

  it("has 5 games per theme", () => {
    for (const theme of THEME_IDS) expect(gamesByTheme(theme)).toHaveLength(5);
  });

  it("keeps every duration within 60-180 s and item bounds sane", () => {
    for (const g of GAMES) {
      expect(g.durationSec[0]).toBeGreaterThanOrEqual(MIN_DURATION_SEC);
      expect(g.durationSec[1]).toBeLessThanOrEqual(MAX_DURATION_SEC);
      expect(g.minItems).toBeLessThanOrEqual(g.maxItems);
      expect(g.titleKey).toBe(`games.${g.id}.title`);
    }
  });

  it("uses every mechanic module at least once", () => {
    const used = new Set(GAMES.map((g) => g.mechanic));
    for (const m of MECHANIC_IDS) expect(used.has(m)).toBe(true);
  });

  it("has a palette for every theme (hex colours, 16-64 entries)", () => {
    for (const theme of THEME_IDS) {
      const p = THEMES[theme].palette;
      expect(p.length).toBeGreaterThanOrEqual(16);
      expect(p.length).toBeLessThanOrEqual(64);
      for (const c of p) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("matches the plan table for the reference game", () => {
    const g = getGameMeta("order-up");
    expect(g).toMatchObject({ theme: "kitchen", mechanic: "listen-pick", itemShape: "listen-choose" });
    expect(g?.skills).toEqual(expect.arrayContaining(["listening", "vocab"]));
  });

  it("implemented games are declared ones; every other declared game fails loudly", async () => {
    const declared = GAMES.map((g) => g.id);
    expect(implementedGameIds()).toContain("order-up");
    for (const id of implementedGameIds()) expect(declared).toContain(id);
    const unbuilt = declared.find((id) => !isImplemented(id));
    if (unbuilt) await expect(loadGame(unbuilt)).rejects.toThrow(/not implemented/);
    await expect(loadGame("nope")).rejects.toThrow(/Unknown/);
  });
});
