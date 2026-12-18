import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { buildBackdrop, buildPlate } from "../../src/games/themes/thriller/suspect-lineup/art";
import { buildLayout } from "../../src/games/themes/thriller/suspect-lineup/layout";
import type { SuspectTuning } from "../../src/games/themes/thriller/suspect-lineup/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const T = TUNING["suspect-lineup"] as unknown as SuspectTuning;
const overlap = (a: Rect, b: Rect) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;

describe("suspect-lineup layout", () => {
  for (const res of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
    const label = `${res.width}x${res.height}`;
    for (const n of [2, 3, 4]) {
      it(`fits ${n} suspects without overlap at ${label}`, () => {
        const L = buildLayout(res.width, res.height, T, n);
        expect(L.slots).toHaveLength(n);
        L.slots.forEach((slot, i) => {
          expect(inside(slot, res.width, res.height)).toBe(true);
          expect(inside(L.busts[i], res.width, res.height)).toBe(true);
          expect(inside(L.captions[i], res.width, res.height)).toBe(true);
          expect(slot.y).toBeGreaterThanOrEqual(L.hud);
          for (let j = i + 1; j < n; j++) expect(overlap(slot, L.slots[j])).toBe(false);
        });
      });
    }
    it(`keeps the patience bar under the HUD at ${label}`, () => {
      const L = buildLayout(res.width, res.height, T, 3);
      expect(L.patience.y).toBeGreaterThanOrEqual(L.hud);
      expect(L.patience.y + L.patience.h).toBeLessThan(L.slots[0].y);
    });
  }

  it("caption is wide enough for a sentence in both orientations", () => {
    const land = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 3);
    const port = buildLayout(ENGINE_CONFIG.portrait.width, ENGINE_CONFIG.portrait.height, T, 3);
    expect(land.captions[0].w).toBeGreaterThanOrEqual(80);
    expect(port.captions[0].w).toBeGreaterThanOrEqual(100);
  });

  it("backdrop and plate buffers build at the right size", () => {
    const L = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 3);
    const b = buildBackdrop(L);
    expect([b.width, b.height]).toEqual([L.width, L.height]);
    expect(b.opaqueCount()).toBeGreaterThan(L.width * L.height * 0.5);
    expect(buildPlate(L.captions[0].w, L.captions[0].h).width).toBe(L.captions[0].w + 2);
  });
});
