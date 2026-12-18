import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { createRng } from "../../src/games/engine/rng";
import { ListenPickLogic } from "../../src/games/mechanics/listen-pick/logic";
import { buildActors } from "./games-helpers";
import { buildLayout } from "../../src/games/themes/kitchen/order-up/layout";
import type { OrderUpTuning } from "../../src/games/themes/kitchen/order-up/layout";
import { hudLayout } from "../../src/games/themes/kitchen/order-up/hud";
import { buildBackdrop, buildBubble, buildCounter, buildDishFrame, buildLight } from "../../src/games/themes/kitchen/order-up/art-world";
import { buildFood, buildHeart } from "../../src/games/themes/kitchen/order-up/art-actors";
import type { ListenChooseItem } from "../../src/games/types";

const T = TUNING["order-up"] as unknown as OrderUpTuning;
const mk = (id: string, answer = 0): ListenChooseItem => ({
  shape: "listen-choose", id, text: id, answer,
  options: [{ label: "a", image: "food/apple" }, { label: "b", image: "food/bread" }, { label: "c", image: "food/cheese" }],
});
const logic = (n = 3) => new ListenPickLogic(Array.from({ length: n }, (_, i) => mk(`i${i}`)), T, ENGINE_CONFIG.scoring, createRng(1));

describe("listen-pick logic", () => {
  it("scores a correct pick, records ms, then moves on after the feedback delay", () => {
    const l = logic();
    l.update(1000);
    const first = l.item;
    expect(l.choose(first.answer)).toBe(true);
    expect(l.phase).toBe("feedback");
    expect(l.results[0]).toMatchObject({ itemId: first.id, correct: true, ms: 1000 });
    expect(l.score.score).toBeGreaterThan(0);
    expect(l.choose(0)).toBeNull(); // locked during feedback
    l.update(T.correctFeedbackMs);
    expect(l.phase).toBe("asking");
    expect(l.item.id).not.toBe(first.id);
    expect(l.patienceFraction).toBe(1);
  });
  it("costs a heart on a wrong pick and holds the reveal longer", () => {
    const l = logic();
    l.choose(1);
    expect(l.hearts).toBe(T.hearts - 1);
    expect(l.feedback).toMatchObject({ correct: false, msLeft: T.wrongRevealMs });
    expect(l.score.combo).toBe(0);
  });
  it("treats running out of patience as a wrong answer", () => {
    const l = logic();
    l.update(T.patienceMs + 1);
    expect(l.phase).toBe("feedback");
    expect(l.feedback?.choice).toBe(-1);
    expect(l.results[0].correct).toBe(false);
  });
  it("ends when hearts run out and rejects out-of-range choices", () => {
    const l = logic();
    expect(l.choose(7)).toBeNull();
    for (let i = 0; i < T.hearts; i++) { l.choose(2); l.update(T.wrongRevealMs); }
    expect(l.isOver).toBe(true);
    expect(l.results).toHaveLength(T.hearts);
  });
  it("cycles through all items before repeating and bumps the serial", () => {
    const l = logic(3);
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) { seen.add(l.item.id); l.choose(0); l.update(T.correctFeedbackMs); }
    expect(seen.size).toBe(3);
    expect(l.serial).toBe(4);
  });
  it("needs at least one item", () => {
    expect(() => new ListenPickLogic([], T, ENGINE_CONFIG.scoring, createRng(1))).toThrow();
  });
});

describe("order-up layout and HUD", () => {
  it("fits 3 dishes without overlap in landscape and portrait", () => {
    for (const res of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
      const l = buildLayout(res.width, res.height, T, 3);
      expect(l.dishes).toHaveLength(3);
      l.dishes.forEach((d, i) => {
        expect(d.x).toBeGreaterThanOrEqual(0);
        expect(d.x + d.w).toBeLessThanOrEqual(res.width);
        expect(d.y + d.h).toBeLessThanOrEqual(res.height);
        if (i > 0) expect(d.x).toBeGreaterThan(l.dishes[i - 1].x + l.dishes[i - 1].w - 1);
      });
      expect(l.bubble.x + l.bubble.w).toBeLessThanOrEqual(res.width);
      expect(l.bubble.y).toBeGreaterThanOrEqual(l.hud);
    }
  });
  it("shrinks dishes for many options and the time bar on narrow screens", () => {
    const l = buildLayout(180, 320, T, 4);
    expect(l.dishes[3].x + l.dishes[3].w).toBeLessThanOrEqual(180);
    expect(hudLayout(180, T.timerBarWidth).barW).toBeLessThan(hudLayout(320, T.timerBarWidth).barW);
    expect(hudLayout(320, T.timerBarWidth).barW).toBe(T.timerBarWidth);
  });
});

describe("order-up procedural art (pure buffers)", () => {
  const L = buildLayout(320, 180, T, 3);
  it("renders non-empty, correctly sized layers", () => {
    for (const b of [buildBackdrop(L), buildCounter(L), buildLight(L)]) {
      expect([b.width, b.height]).toEqual([320, 180]);
      expect(b.opaqueCount()).toBeGreaterThan(1000);
    }
    expect(buildBubble(128, 26).opaqueCount()).toBeGreaterThan(3000);
    expect(buildDishFrame(L.dishes[0], "good").width).toBe(L.dishes[0].w + 2);
    expect(buildHeart().opaqueCount()).toBeGreaterThan(20);
  });
  it("has 16x16 hand-authored food sprites and none for unknown keys", () => {
    for (const k of ["apple", "bread", "cheese"]) {
      const f = buildFood(k);
      expect([f?.width, f?.height]).toEqual([16, 16]);
    }
    expect(buildFood("unicorn")).toBeNull();
  });
  it("the light overlay is dithered (partial coverage), not a flat wash", () => {
    const light = buildLight(L);
    const total = (L.height - L.hud) * L.width;
    expect(light.opaqueCount()).toBeGreaterThan(total * 0.05);
    expect(light.opaqueCount()).toBeLessThan(total * 0.9);
  });
  it("actors build", () => {
    expect(buildActors().every((b) => b.opaqueCount() > 500)).toBe(true);
  });
});
