import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG } from "../../src/games/config";
import { createRng } from "../../src/games/engine/rng";
import { SliceLogic, binLabel, segmentHitsRect } from "../../src/games/mechanics/sort-bins/slice-logic";
import type { SliceConfig } from "../../src/games/mechanics/sort-bins/slice-logic";
import { FOOD_GRIDS, FOOD_KEYS, FOOD_LEGEND, buildFood } from "../../src/games/themes/kitchen/_shared/food-sprites";
import type { CategorizeItem } from "../../src/games/types";

const CONCEPT_KEYS = ["apple", "bread", "cheese", "milk", "water", "egg", "fish", "rice", "soup", "cake", "butter", "salad"];

describe("kitchen food sprites", () => {
  it("covers all 12 food concepts with 16x16 grids using only legend colours", () => {
    expect([...FOOD_KEYS].sort()).toEqual([...CONCEPT_KEYS].sort());
    for (const k of CONCEPT_KEYS) {
      const rows = FOOD_GRIDS[k];
      expect(rows).toHaveLength(16);
      for (const r of rows) {
        expect(r).toHaveLength(16);
        for (const c of r) expect(c === "." || c in FOOD_LEGEND).toBe(true);
      }
      expect(buildFood(`food/${k}`)?.opaqueCount()).toBeGreaterThan(40);
    }
  });
  it("returns null for unknown images so callers fall back to a text label", () => {
    expect(buildFood("food/unicorn")).toBeNull();
    expect(buildFood(undefined)).toBeNull();
  });
});

const CFG: SliceConfig = { hearts: 3, slots: 4, matchMax: 2, roundMs: 8000, settleMs: 500 };
const bins = ["dairy", "fruit", "drink"];
const items: CategorizeItem[] = Array.from({ length: 12 }, (_, i) => ({ shape: "categorize", id: `i${i}`, label: `w${i}`, bins, bin: i % 3 }));

describe("slice logic (chop-chop)", () => {
  it("only matching ingredients are correct to slice, and a wrong slice costs a heart", () => {
    const l = new SliceLogic(items, CFG, ENGINE_CONFIG.scoring, createRng(3));
    const good = l.board.findIndex((g) => g.matches);
    const bad = l.board.findIndex((g) => !g.matches);
    expect(l.board.every((g) => (binLabel(g.item) === l.rule) === g.matches)).toBe(true);
    expect(l.slice(bad)).toBe(false);
    expect(l.hearts).toBe(CFG.hearts - 1);
    expect(l.slice(bad)).toBeNull();
    expect(l.slice(good)).toBe(true);
    expect(l.score.score).toBeGreaterThan(0);
  });
  it("settles the round when all matches are sliced, then deals a new board; misses count as wrong", () => {
    const l = new SliceLogic(items, CFG, ENGINE_CONFIG.scoring, createRng(5));
    l.board.forEach((g, i) => { if (g.matches) l.slice(i); });
    expect(l.phase).toBe("settle");
    const round = l.round;
    l.update(CFG.settleMs);
    expect(l.round).toBe(round + 1);
    l.update(CFG.roundMs + 1);
    expect(l.results.some((r) => !r.correct)).toBe(true);
    expect(l.hearts).toBeLessThan(CFG.hearts);
  });
  it("is deterministic for a seed and needs items", () => {
    const a = new SliceLogic(items, CFG, ENGINE_CONFIG.scoring, createRng(9));
    const b = new SliceLogic(items, CFG, ENGINE_CONFIG.scoring, createRng(9));
    expect(a.board.map((g) => g.item.id)).toEqual(b.board.map((g) => g.item.id));
    expect(() => new SliceLogic([], CFG, ENGINE_CONFIG.scoring, createRng(1))).toThrow();
  });
  it("detects fast swipes crossing a rectangle", () => {
    const r = { x: 10, y: 10, w: 10, h: 10 };
    expect(segmentHitsRect(0, 15, 40, 15, r)).toBe(true);
    expect(segmentHitsRect(0, 0, 40, 5, r)).toBe(false);
  });
});
