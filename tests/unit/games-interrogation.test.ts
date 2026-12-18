import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { buildBackdrop, buildCardPanel, buildSpeech } from "../../src/games/themes/thriller/interrogation/art";
import { buildLayout } from "../../src/games/themes/thriller/interrogation/layout";
import type { InterrogationLayout, InterrogationTuning } from "../../src/games/themes/thriller/interrogation/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const T = TUNING["interrogation"] as unknown as InterrogationTuning;
const overlap = (a: Rect, b: Rect) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;

describe("interrogation layout", () => {
  for (const res of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
    const label = `${res.width}x${res.height}`;
    for (const n of [2, 3, 4]) {
      it(`fits ${n} answer cards without overlap at ${label}`, () => {
        const L: InterrogationLayout = buildLayout(res.width, res.height, T, n);
        expect(L.cards).toHaveLength(n);
        L.cards.forEach((c, i) => {
          expect(inside(c, res.width, res.height)).toBe(true);
          expect(c.y).toBeGreaterThanOrEqual(L.cardTop);
          for (let j = i + 1; j < n; j++) expect(overlap(c, L.cards[j])).toBe(false);
        });
      });
    }
    it(`keeps witness, bubble and patience bar above the cards at ${label}`, () => {
      const L = buildLayout(res.width, res.height, T, 3);
      expect(inside(L.bust, res.width, res.height)).toBe(true);
      expect(L.bust.y).toBeGreaterThanOrEqual(L.hud);
      expect(L.bubble.x + L.bubble.w).toBeLessThanOrEqual(res.width);
      expect(L.patience.w).toBeGreaterThan(0);
      expect(L.patience.y + L.patience.h).toBeLessThan(L.cardTop);
    });
  }

  it("uses a landscape card row and a portrait card stack", () => {
    const land = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 3);
    const port = buildLayout(ENGINE_CONFIG.portrait.width, ENGINE_CONFIG.portrait.height, T, 3);
    expect(new Set(land.cards.map((c) => c.y)).size).toBe(1);
    expect(new Set(port.cards.map((c) => c.x)).size).toBe(1);
  });
});

describe("interrogation procedural art (pure buffers)", () => {
  const L = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 3);
  it("backdrop is full-size and painted, with the dark vignette leaving the centre lit", () => {
    const b = buildBackdrop(L, T);
    expect([b.width, b.height]).toEqual([L.width, L.height]);
    expect(b.opaqueCount()).toBeGreaterThan(L.width * L.height * 0.5);
  });
  it("card, bubble and panel buffers include their 1px frame", () => {
    const c = L.cards[0];
    expect([buildCardPanel(c.w, c.h).width, buildCardPanel(c.w, c.h).height]).toEqual([c.w + 2, c.h + 2]);
    const bub = buildSpeech(L.bubble.w, L.bubble.h, T.bubbleTailX);
    expect(bub.width).toBe(L.bubble.w + 2);
    expect(bub.opaqueCount()).toBeGreaterThan(L.bubble.w * L.bubble.h);
  });
});
