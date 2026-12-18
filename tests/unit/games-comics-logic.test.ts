import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG } from "../../src/games/config";
import { createRng } from "../../src/games/engine/rng";
import { ClozePanelLogic, clozeText } from "../../src/games/mechanics/cloze-panel/logic";
import { SortBinsLogic } from "../../src/games/mechanics/sort-bins/choose-bin";
import { ArrangeLogic } from "../../src/games/mechanics/shuffle/arrange";
import { MemoryLogic } from "../../src/games/mechanics/memory/logic";
import { CatcherLogic } from "../../src/games/mechanics/catcher/logic";
import { buildHero, buildVillain } from "../../src/games/themes/comics/_shared/art-actors";
import { buildBubble, buildPop } from "../../src/games/themes/comics/_shared/art-world";

const S = ENGINE_CONFIG.scoring;
const round = { hearts: 2, patienceMs: 5000, correctFeedbackMs: 500, wrongRevealMs: 900 };
const cloze = (id: string) => ({ shape: "cloze" as const, id, before: "a ", after: " b", options: ["x", "y", "z"], answer: 1 });

describe("cloze-panel / sort-bins rounds", () => {
  it("fills the blank only once answered and scores a correct pick", () => {
    const l = new ClozePanelLogic([cloze("1"), cloze("2")], round, S, createRng(1));
    expect(l.bubbleText).toBe("a ____ b");
    expect(l.choose(1)).toBe(true);
    expect(l.bubbleText).toBe("a y b");
    expect(l.score.score).toBeGreaterThan(0);
    expect(clozeText(cloze("1"), "q")).toBe("a q b");
  });
  it("ends when hearts run out", () => {
    const l = new SortBinsLogic([{ shape: "categorize", id: "c", label: "x", bins: ["der", "die"], bin: 0 }], round, S, createRng(1));
    for (let i = 0; i < round.hearts; i++) { l.choose(1); l.update(round.wrongRevealMs); }
    expect(l.isOver).toBe(true);
    expect(l.choose(5)).toBeNull();
  });
});

describe("arrange (panel-shuffle)", () => {
  const cfg = { hearts: 2, itemMs: 20000, correctFeedbackMs: 500, wrongRevealMs: 900, reshuffleTries: 5 };
  it("accepts the right order, rejects a wrong one, is deterministic", () => {
    const item = { shape: "sequence" as const, id: "s", tokens: ["a", "b", "c"] };
    const run = (order: string[]) => {
      const l = new ArrangeLogic([item], cfg, S, createRng(3));
      for (const t of order) l.place(l.pool.findIndex((p, i) => p === t && !l.isUsed(i)));
      return l;
    };
    expect(run(["a", "b", "c"]).feedback?.correct).toBe(true);
    const bad = run(["b", "a", "c"]);
    expect(bad.feedback?.correct).toBe(false);
    expect(bad.shown).toEqual(["a", "b", "c"]);
    expect(run([]).pool).toEqual(new ArrangeLogic([item], cfg, S, createRng(3)).pool);
  });
});

describe("memory (villain-memory)", () => {
  const items = ["p1", "p2", "p3"].map((id) => ({ shape: "pair" as const, id, a: `a${id}`, b: `b${id}` }));
  it("matches opposite sides of one pair, holds mismatches, ends after the last board", () => {
    const l = new MemoryLogic(items, { pairsPerBoard: 2, mismatchHoldMs: 300, boardPauseMs: 100 }, S, createRng(2));
    const idx = (pair: number, side: number) => l.cards.findIndex((c) => c.pair === pair && c.side === side);
    l.flip(idx(0, 0)); l.flip(idx(1, 1));
    expect(l.locked).toBe(true);
    expect(l.flip(idx(0, 1))).toBe(false);
    l.update(300);
    l.flip(idx(0, 0)); l.flip(idx(0, 1));
    l.flip(idx(1, 0)); l.flip(idx(1, 1));
    expect(l.results.map((r) => r.correct)).toEqual([false, false]);
    l.update(100);
    expect(l.board).toBe(1);
    l.flip(idx(0, 0)); l.flip(idx(0, 1));
    l.update(100);
    expect(l.isOver).toBe(true);
  });
});

describe("catcher (letter-rescue)", () => {
  const cfg = { hearts: 3, fallMs: 1000, spawnEveryMs: 200, needChance: 1, wordMs: 60000, correctFeedbackMs: 400, wrongRevealMs: 800, laneGap: 0.3 };
  it("completes a word when the hero catches the needed letters, deterministically", () => {
    const run = () => {
      const l = new CatcherLogic([{ shape: "spell", id: "w", prompt: "p", target: "ab" }], 3, cfg, S, createRng(5));
      for (let t = 0; t < 400 && !l.feedback; t++) {
        // go to a lane holding only needed letters (never stand under a decoy)
        const safe = Array.from({ length: l.lanes }, (_, i) => i).filter((i) => l.letters.every((x) => x.lane !== i || x.char === l.needed));
        const need = l.letters.find((x) => x.char === l.needed && safe.includes(x.lane));
        l.moveTo(need ? need.lane : (safe[0] ?? 0));
        l.update(50);
      }
      return l;
    };
    const l = run();
    expect(l.feedback?.correct).toBe(true);
    expect(l.results[0]).toMatchObject({ itemId: "w", correct: true });
    expect(run().results).toEqual(l.results);
  });
});

describe("comics shared art", () => {
  it("renders non-empty shaded sprites", () => {
    expect(buildHero("cheer").opaqueCount()).toBeGreaterThan(600);
    expect(buildVillain("hurt").opaqueCount()).toBeGreaterThan(600);
    expect(buildPop("POW", true).opaqueCount()).toBeGreaterThan(300);
    expect(buildBubble({ w: 80, h: 30, mood: "idle", tailX: 20, tail: "down" }).opaqueCount()).toBeGreaterThan(1500);
  });
});
