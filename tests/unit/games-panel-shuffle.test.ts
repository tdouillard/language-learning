import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { panelLayout } from "../../src/games/themes/comics/panel-shuffle/layout";
import type { PanelTuning } from "../../src/games/themes/comics/panel-shuffle/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const T = TUNING["panel-shuffle"] as unknown as PanelTuning;
const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
const overlap = (a: Rect, b: Rect) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

describe("panel-shuffle layout", () => {
  for (const res of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
    for (const n of [3, 4, 6, 8]) {
      it(`fits ${n} panels without overlap at ${res.width}x${res.height}`, () => {
        const L = panelLayout(res.width, res.height, T, n);
        const all = [...L.panels, ...L.chips];
        expect(L.panels).toHaveLength(n);
        expect(L.chips).toHaveLength(n);
        all.forEach((r) => {
          expect(inside(r, res.width, res.height)).toBe(true);
          expect(r.w).toBeGreaterThan(0);
          expect(r.h).toBeGreaterThan(0);
        });
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
        L.panels.forEach((r) => expect(r.y).toBeGreaterThanOrEqual(L.barY + T.patienceBarH));
      });
    }
  }

  it("lays 4 panels in one row on landscape and 2x2 on portrait", () => {
    const l = panelLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 4);
    expect(new Set(l.panels.map((r) => r.y)).size).toBe(1);
    const p = panelLayout(ENGINE_CONFIG.portrait.width, ENGINE_CONFIG.portrait.height, T, 4);
    expect(new Set(p.panels.map((r) => r.y)).size).toBe(2);
    expect(new Set(p.panels.map((r) => r.x)).size).toBe(2);
  });
});
