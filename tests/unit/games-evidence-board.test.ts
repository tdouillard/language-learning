import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { buildBackdrop, buildString } from "../../src/games/themes/thriller/evidence-board/art";
import { buildLayout, stringEnds } from "../../src/games/themes/thriller/evidence-board/layout";
import type { EvidenceTuning } from "../../src/games/themes/thriller/evidence-board/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const T = TUNING["evidence-board"] as unknown as EvidenceTuning;
const overlap = (a: Rect, b: Rect) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;

describe("evidence-board layout", () => {
  for (const res of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
    const label = `${res.width}x${res.height}`;
    for (const rows of [2, 4, 6]) {
      it(`fits ${rows} rows in two columns without overlap at ${label}`, () => {
        const L = buildLayout(res.width, res.height, T, rows);
        expect(L.left).toHaveLength(rows);
        expect(L.right).toHaveLength(rows);
        const all = [...L.left, ...L.right];
        all.forEach((r) => expect(inside(r, res.width, res.height)).toBe(true));
        expect(L.left[0].x + L.left[0].w).toBeLessThan(L.right[0].x);
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
        L.left.forEach((r) => expect(r.y).toBeGreaterThanOrEqual(L.hud));
      });
    }
    it(`draws strings from the clue edge to the match edge at ${label}`, () => {
      const L = buildLayout(res.width, res.height, T, 4);
      const { from, to } = stringEnds(L, 0, 3);
      expect(from[0]).toBe(L.left[0].x + L.left[0].w);
      expect(to[0]).toBe(L.right[3].x);
      const b = buildString(L, 0, 3, T, false);
      expect(b.opaqueCount()).toBeGreaterThan(20);
      expect(buildBackdrop(L).opaqueCount()).toBeGreaterThan(L.width * L.height * 0.5);
    });
  }
});
