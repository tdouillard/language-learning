import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { createRng } from "../../src/games/engine/rng";
import { ChainLogic } from "../../src/games/mechanics/chain/logic";
import type { ChainConfig } from "../../src/games/mechanics/chain/logic";
import { DoorsLogic } from "../../src/games/mechanics/doors/logic";
import type { DoorsConfig } from "../../src/games/mechanics/doors/logic";
import { RunnerLogic } from "../../src/games/mechanics/runner/logic";
import type { RunnerConfig } from "../../src/games/mechanics/runner/logic";
import { ShooterLogic } from "../../src/games/mechanics/shooter/logic";
import type { ShooterConfig } from "../../src/games/mechanics/shooter/logic";
import { TyperLogic, extraKeys, keyboardRows } from "../../src/games/mechanics/typer/logic";
import type { TyperConfig } from "../../src/games/mechanics/typer/logic";
import { buildLayout, bulletY, enemyTop, laneAt, laneCenter, markPos, stepLane } from "../../src/games/themes/video-games/pixel-blaster/layout";
import type { BlasterTuning } from "../../src/games/themes/video-games/pixel-blaster/layout";
import { buildBackdrop, buildEnemy, buildShip } from "../../src/games/themes/video-games/pixel-blaster/art";
import { NEON_ACCENTS } from "../../src/games/themes/video-games/_shared/art";

const S = ENGINE_CONFIG.scoring;
const choice = (id: string, answer = 1) => ({ id, prompt: id, options: ["a", "b", "c"], answer });

describe("shooter logic (pixel-blaster)", () => {
  const cfg = TUNING["pixel-blaster"] as unknown as ShooterConfig;
  it("a bullet up the right lane resolves the wave as correct", () => {
    const l = new ShooterLogic([choice("x")], cfg, S, createRng(1));
    expect(l.fire(1)).toBe(true);
    expect(l.fire(0)).toBe(false); // one bullet at a time
    for (let i = 0; i < 400 && l.phase === "falling"; i++) l.update(10);
    expect(l.feedback).toMatchObject({ lane: 1, correct: true });
    expect(l.score.score).toBeGreaterThan(0);
  });
  it("a wrong lane costs a heart; reaching the ship counts as wrong; hearts end the game", () => {
    const l = new ShooterLogic([choice("x")], cfg, S, createRng(1));
    l.fire(0);
    for (let i = 0; i < 400 && l.phase === "falling"; i++) l.update(10);
    expect(l.hearts).toBe(cfg.hearts - 1);
    l.update(cfg.wrongRevealMs);
    l.update(cfg.fallMs + 1);
    expect(l.feedback?.lane).toBe(-1);
    l.update(cfg.wrongRevealMs);
    l.update(cfg.fallMs + 1);
    l.update(cfg.wrongRevealMs);
    expect(l.isOver).toBe(true);
    expect(l.results.every((r) => !r.correct)).toBe(true);
  });
  it("is deterministic for a given seed", () => {
    const run = () => {
      const l = new ShooterLogic([choice("a"), choice("b"), choice("c")], cfg, S, createRng(7));
      const ids: string[] = [];
      for (let i = 0; i < 3; i++) { ids.push(l.item.id); l.fire(1); while (l.phase === "falling") l.update(10); l.update(cfg.correctFeedbackMs); }
      return ids;
    };
    expect(run()).toEqual(run());
  });
});

describe("runner logic (article-runner)", () => {
  const cfg = TUNING["article-runner"] as unknown as RunnerConfig;
  it("commits once and judges when the gate arrives", () => {
    const l = new RunnerLogic([choice("x")], cfg, S, createRng(1));
    expect(l.choose(1)).toBe(true);
    expect(l.choose(0)).toBe(false);
    l.update(cfg.approachMs);
    expect(l.feedback).toMatchObject({ choice: 1, correct: true });
  });
  it("no commitment is a miss", () => {
    const l = new RunnerLogic([choice("x")], cfg, S, createRng(1));
    l.update(cfg.approachMs);
    expect(l.feedback).toMatchObject({ choice: -1, correct: false });
    expect(l.hearts).toBe(cfg.hearts - 1);
  });
});

describe("typer logic (boss-typer)", () => {
  const cfg = TUNING["boss-typer"] as unknown as TyperConfig;
  const item = { id: "w", prompt: "house", target: "Haus" };
  it("a clean word damages the boss; a mistake does not", () => {
    const l = new TyperLogic([item], cfg, S, createRng(1));
    for (const c of "haus") expect(l.type(c)).toBe("hit");
    expect(l.hp).toBe(cfg.bossHp - cfg.damage);
    l.update(cfg.correctFeedbackMs);
    expect(l.type("x")).toBe("miss");
    for (const c of "haus") l.type(c);
    expect(l.results.map((r) => r.correct)).toEqual([true, false]);
    expect(l.hp).toBe(cfg.bossHp - cfg.damage);
  });
  it("timing out costs a heart; defeating the boss ends the game", () => {
    const l = new TyperLogic([item], cfg, S, createRng(1));
    l.update(cfg.wordBaseMs + cfg.wordPerCharMs * 4 + 1);
    expect(l.hearts).toBe(cfg.hearts - 1);
    const w = new TyperLogic([item], { ...cfg, bossHp: 1 }, S, createRng(1));
    for (const c of "haus") w.type(c);
    w.update(cfg.correctFeedbackMs);
    expect(w.won && w.isOver).toBe(true);
  });
  it("builds a keyboard that includes extra characters", () => {
    expect(extraKeys([{ id: "a", prompt: "", target: "Füße" }])).toEqual(["ß", "ü"]);
    const rows = keyboardRows(["ß", "ü"], 8);
    expect(rows.flat()).toHaveLength(28);
    expect(Math.max(...rows.map((r) => r.length))).toBeLessThanOrEqual(8);
  });
});

describe("doors logic (dungeon-doors)", () => {
  const cfg = TUNING["dungeon-doors"] as unknown as DoorsConfig;
  it("right door advances the depth, torch burning out is wrong", () => {
    const l = new DoorsLogic([choice("x")], cfg, S, createRng(1));
    expect(l.open(1)).toBe(true);
    l.update(cfg.correctFeedbackMs);
    expect(l.depth).toBe(2);
    l.update(cfg.torchMs + 1);
    expect(l.feedback?.choice).toBe(-1);
    expect(l.hearts).toBe(cfg.hearts - 1);
  });
});

describe("chain logic (combo-chain)", () => {
  const cfg = TUNING["combo-chain"] as unknown as ChainConfig;
  const item = { id: "s", tokens: ["ich", "gehe", "nach", "Hause"] };
  it("builds the chain in order and a clean chain is correct", () => {
    const l = new ChainLogic([item], cfg, S, createRng(3));
    expect(l.blockCount).toBe(4);
    for (const tok of item.tokens) {
      const b = Array.from({ length: 4 }, (_, i) => i).find((i) => !l.isUsed(i) && l.blockText(i) === tok) as number;
      expect(l.pick(b)).toBe("ok");
    }
    expect(l.feedback?.correct).toBe(true);
    expect(l.score.bestCombo).toBe(4);
  });
  it("a wrong block resets the combo and too many mistakes break the chain", () => {
    const l = new ChainLogic([item], cfg, S, createRng(3));
    const wrong = Array.from({ length: 4 }, (_, i) => i).find((i) => l.blockText(i) !== item.tokens[0]) as number;
    for (let i = 0; i <= cfg.maxMistakes; i++) expect(l.pick(wrong)).toBe("bad");
    expect(l.phase).toBe("feedback");
    expect(l.feedback?.broke).toBe(true);
    expect(l.hearts).toBe(cfg.hearts - 1);
  });
});

describe("pixel-blaster layout and art", () => {
  const T = TUNING["pixel-blaster"] as unknown as BlasterTuning;
  it("fits lanes in landscape and portrait", () => {
    for (const r of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
      const L = buildLayout(r.width, r.height, T, 4);
      expect(L.travel).toBeGreaterThan(30);
      expect(laneAt(L, r.width + 50, r.height)).toBe(3);
      expect(L.labelW).toBeGreaterThan(20);
    }
  });
  it("landscape keeps one row of lanes; portrait packs them into a wider 2x2 grid", () => {
    const land = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 4);
    const port = buildLayout(ENGINE_CONFIG.portrait.width, ENGINE_CONFIG.portrait.height, T, 4);
    expect([land.columns, land.rows]).toEqual([4, 1]);
    expect([port.columns, port.rows]).toEqual([T.portraitColumns, 2]);
    expect(port.labelW).toBeGreaterThan(Math.floor(port.width / 4) * 2 - 10); // twice a 4-lane label, roughly
    expect(port.labelW).toBeGreaterThanOrEqual(land.labelW);
    expect(port.labelFont).toBeGreaterThan(land.labelFont);
    const centers = [0, 1, 2, 3].map((n) => laneCenter(port, n));
    expect(centers[0]).toBe(centers[2]);
    expect(enemyTop(port, 0, 2) - enemyTop(port, 0, 0)).toBe(port.rowStride);
    expect(laneAt(port, 10, port.fieldTop + 1)).toBe(0);
    expect(laneAt(port, port.width - 10, port.shipY - 1)).toBe(3);
    expect(laneAt(port, 10, port.shipY - 1)).toBe(2);
    // with 3 options the missing bottom-right cell falls back to the lane above it
    expect(laneAt(buildLayout(180, 320, T, 3), port.width - 10, port.shipY - 1)).toBe(1);
    // the lowest block still clears the ship
    expect(enemyTop(port, 1, 3) + port.blockH).toBeLessThan(port.shipY);
    // the bullet leaves the ship and meets its own block
    expect(bulletY(port, 1, 3, 0.4)).toBeGreaterThan(bulletY(port, 0.5, 3, 0.4));
    expect(bulletY(port, 0.4, 3, 0.4)).toBe(enemyTop(port, 0.4, 3) + port.blockH);
  });
  it("portrait keys move by column (dx) and row (dy); landscape steps through lanes", () => {
    const port = buildLayout(180, 320, T, 4);
    expect(stepLane(port, 0, 1, 0)).toBe(1);
    expect(stepLane(port, 1, 1, 0)).toBe(1); // edge
    expect(stepLane(port, 0, 0, 1)).toBe(2);
    expect(stepLane(port, 3, 0, -1)).toBe(1);
    expect(stepLane(port, 2, -1, 0)).toBe(2);
    expect(stepLane(buildLayout(180, 320, T, 3), 1, 0, 1, 3)).toBe(1); // no cell below
    const land = buildLayout(320, 180, T, 4);
    expect(stepLane(land, 1, 1, 0)).toBe(2);
    expect(stepLane(land, 3, 1, 0)).toBe(3);
    expect(stepLane(land, 1, 0, 1)).toBe(1);
  });
  it("the result mark sits inside its enemy body, clear of the label above", () => {
    for (const r of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
      const L = buildLayout(r.width, r.height, T, 4);
      for (let lane = 0; lane < 4; lane++) {
        const top = enemyTop(L, 0.5, lane);
        const m = markPos(L, lane, top, 18, 14);
        expect(m.y).toBeGreaterThanOrEqual(top);
        expect(m.y + 14).toBeLessThanOrEqual(top + 14 * T.enemyScale);
        if (lane >= L.columns) expect(m.y).toBeGreaterThan(enemyTop(L, 0.5, lane - L.columns) + L.blockH);
      }
    }
  });
  it("renders shaded, outlined, non-empty sprites", () => {
    const L = buildLayout(320, 180, T, 3);
    expect(buildBackdrop(L).opaqueCount()).toBeGreaterThan(20000);
    expect(buildShip().opaqueCount()).toBeGreaterThan(80);
    for (let lane = 0; lane < 3; lane++) for (const f of [0, 1]) {
      const e = buildEnemy(lane, NEON_ACCENTS[lane], f);
      expect([e.width, e.height]).toEqual([16, 14]);
      expect(e.opaqueCount()).toBeGreaterThan(60);
    }
  });
});
