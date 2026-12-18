import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { assembleLayout } from "../../src/games/themes/kitchen/_shared/assemble-layout";
import type { AssembleTuning } from "../../src/games/themes/kitchen/_shared/assemble-layout";
import { chopLayout } from "../../src/games/themes/kitchen/chop-chop/layout";
import type { ChopTuning } from "../../src/games/themes/kitchen/chop-chop/layout";
import { spiceLayout } from "../../src/games/themes/kitchen/spice-rack/layout";
import type { SpiceTuning } from "../../src/games/themes/kitchen/spice-rack/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
const overlap = (a: Rect, b: Rect) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const orientations = [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait];

describe("assemble layout (recipe-steps, word-kitchen)", () => {
  for (const id of ["recipe-steps", "word-kitchen"] as const) {
    const T = TUNING[id] as unknown as AssembleTuning;
    for (const res of orientations) {
      for (const n of [2, 4, 8]) {
        it(`${id}: fits ${n} tokens in strip and pool at ${res.width}x${res.height}`, () => {
          const L = assembleLayout(res.width, res.height, T, n);
          expect(L.strip).toHaveLength(n);
          expect(L.pool).toHaveLength(n);
          const all = [...L.strip, ...L.pool];
          all.forEach((r) => expect(inside(r, res.width, res.height)).toBe(true));
          all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
          expect(L.pool[n - 1].y).toBeGreaterThan(L.strip[0].y);
          expect(inside(L.prompt, res.width, res.height)).toBe(true);
          expect(L.patience.y).toBeGreaterThanOrEqual(L.prompt.y + L.prompt.h);
        });
      }
    }
  }
});

describe("chop-chop layout", () => {
  const T = TUNING["chop-chop"] as unknown as ChopTuning;
  for (const res of orientations) {
    it(`fits ${T.slots} ingredient cells under the recipe card at ${res.width}x${res.height}`, () => {
      const L = chopLayout(res.width, res.height, T);
      expect(L.cells).toHaveLength(T.slots);
      L.cells.forEach((c, i) => {
        expect(inside(c, res.width, res.height)).toBe(true);
        expect(c.y).toBeGreaterThan(L.timer.y);
        L.cells.slice(i + 1).forEach((o) => expect(overlap(c, o)).toBe(false));
      });
      expect(inside(L.recipe, res.width, res.height)).toBe(true);
    });
  }
});

describe("spice-rack layout", () => {
  const T = TUNING["spice-rack"] as unknown as SpiceTuning;
  for (const res of orientations) {
    for (const bins of [2, 3, 4]) {
      it(`fits ${bins} drawers under the jar at ${res.width}x${res.height}`, () => {
        const L = spiceLayout(res.width, res.height, T, bins);
        expect(L.drawers).toHaveLength(bins);
        L.drawers.forEach((d, i) => {
          expect(inside(d, res.width, res.height)).toBe(true);
          expect(d.y).toBeGreaterThan(L.patience.y + L.patience.h);
          L.drawers.slice(i + 1).forEach((o) => expect(overlap(d, o)).toBe(false));
        });
        expect(inside(L.jar, res.width, res.height)).toBe(true);
        expect(L.jar.y).toBeGreaterThanOrEqual(L.hud);
      });
    }
  }
});
