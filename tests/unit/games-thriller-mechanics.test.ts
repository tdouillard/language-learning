import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG } from "../../src/games/config";
import { createRng } from "../../src/games/engine/rng";
import { ConnectLogic } from "../../src/games/mechanics/connect/logic";
import { DialsLogic, buildAlphabet } from "../../src/games/mechanics/dials/logic";
import { ErrorSpotLogic } from "../../src/games/mechanics/error-spot/logic";
import { TimedChoiceLogic, fuseMs } from "../../src/games/mechanics/timed-choice/logic";
import { linePoints } from "../../src/games/themes/thriller/_shared/draw";
import type { ChoiceItem, ErrorSpotItem, PairItem, SpellItem } from "../../src/games/types";

const S = ENGINE_CONFIG.scoring;

describe("timed-choice logic", () => {
  const cfg = { hearts: 2, baseMs: 5000, minMs: 2000, shrinkMs: 500, correctFeedbackMs: 100, wrongRevealMs: 200 };
  const items: ChoiceItem[] = [0, 1, 2].map((i) => ({ shape: "choice", id: `c${i}`, prompt: "p", options: ["a", "b", "c", "d"], answer: i }));
  it("shuffles options but keeps the answer pointing at the right one", () => {
    const l = new TimedChoiceLogic(items, cfg, S, createRng(3));
    expect(l.options[l.answer]).toBe(l.item.options[l.item.answer]);
    expect(l.choose(l.answer)).toBe(true);
    expect(l.results[0].correct).toBe(true);
  });
  it("shrinks the fuse with the streak down to the floor", () => {
    expect(fuseMs(cfg, 0)).toBe(5000);
    expect(fuseMs(cfg, 4)).toBe(3000);
    expect(fuseMs(cfg, 99)).toBe(2000);
  });
  it("a burnt fuse costs a heart and the game ends when hearts run out", () => {
    const l = new TimedChoiceLogic(items, cfg, S, createRng(3));
    for (let i = 0; i < cfg.hearts; i++) { l.update(cfg.baseMs + 1); l.update(cfg.wrongRevealMs); }
    expect(l.isOver).toBe(true);
    expect(l.results.every((r) => !r.correct)).toBe(true);
  });
  it("is deterministic for a seed", () => {
    const run = (): string[] => { const l = new TimedChoiceLogic(items, cfg, S, createRng(9)); return [...l.options, l.item.id]; };
    expect(run()).toEqual(run());
  });
});

describe("error-spot logic", () => {
  const cfg = { hearts: 2, patienceMs: 3000, correctFeedbackMs: 100, wrongRevealMs: 200 };
  const items: ErrorSpotItem[] = [0, 1, 2].map((i) => ({ shape: "error-spot", id: `e${i}`, sentences: ["ok1", "bad", "ok2"], wrong: 1 + 0 * i }));
  it("maps the wrong sentence through the shuffle", () => {
    const l = new ErrorSpotLogic(items, cfg, S, createRng(5));
    expect(l.sentences[l.wrong]).toBe("bad");
    expect(l.choose(l.wrong)).toBe(true);
    expect(l.choose(0)).toBeNull();
  });
  it("wrong pick and timeout cost hearts", () => {
    const l = new ErrorSpotLogic(items, cfg, S, createRng(5));
    l.choose((l.wrong + 1) % 3);
    expect(l.hearts).toBe(1);
    l.update(cfg.wrongRevealMs);
    l.update(cfg.patienceMs + 1);
    l.update(cfg.wrongRevealMs);
    expect(l.isOver).toBe(true);
  });
});

describe("dials logic", () => {
  const cfg = { hearts: 2, maxAttempts: 2, itemMs: 8000, attemptFeedbackMs: 300, correctFeedbackMs: 100, wrongRevealMs: 200 };
  const items: SpellItem[] = [{ shape: "spell", id: "s1", prompt: "dog", target: "Hund" }, { shape: "spell", id: "s2", prompt: "ice", target: "Eis-Bar" }];
  it("builds a sorted lower-case alphabet from targets only", () => {
    expect(buildAlphabet(items).join("")).toBe("abdehinrsu");
  });
  it("starts scrambled, fixes non-letters, and solves by rotating or typing", () => {
    const l = new DialsLogic(items, cfg, S, createRng(2));
    const target = l.item.target.toLowerCase();
    expect(l.value).not.toBe(target);
    l.locked.forEach((lk, i) => lk && expect(l.letterAt(i)).toBe(target[i]));
    for (let i = 0; i < l.count; i++) { l.selectDial(i); if (!l.locked[i]) l.setChar(target[i]); }
    expect(l.value).toBe(target);
    expect(l.submit()?.every(Boolean)).toBe(true);
    expect(l.phase).toBe("feedback");
    expect(l.results[0]).toMatchObject({ correct: true });
  });
  it("a wrong combination uses an attempt; the last one locks the vault and reveals the word", () => {
    const l = new DialsLogic(items, cfg, S, createRng(2));
    const first = l.item.target.toLowerCase();
    expect(l.submit()?.some((ok) => !ok)).toBe(true);
    expect(l.phase).toBe("turning");
    l.submit();
    expect(l.phase).toBe("feedback");
    expect(l.solved).toBe(false);
    expect(l.value).toBe(first);
    expect(l.hearts).toBe(1);
  });
  it("rotates with wrap-around and ignores locked dials", () => {
    const l = new DialsLogic([items[1]], cfg, S, createRng(1));
    const lockedIdx = l.locked.indexOf(true);
    expect(l.rotate(lockedIdx, 1)).toBe(false);
    const before = l.letterAt(0);
    for (let i = 0; i < l.alphabet.length; i++) l.rotate(0, 1);
    expect(l.letterAt(0)).toBe(before);
  });
});

describe("connect logic", () => {
  const cfg = { hearts: 2, pairsPerRound: 3, wrongFeedbackMs: 100, roundClearMs: 100, quickLinkMs: 2000 };
  const items: PairItem[] = ["a", "b", "c", "d", "e"].map((k) => ({ shape: "pair", id: k, a: k.toUpperCase(), b: k + k }));
  const pairUp = (l: ConnectLogic, i: number): [number, number] => [i, l.right.findIndex((c) => c.itemId === l.left[i].itemId)];
  it("links matching cards and clears the round", () => {
    const l = new ConnectLogic(items, cfg, S, createRng(4));
    for (let i = 0; i < 3; i++) { const [a, b] = pairUp(l, i); expect(l.pick(0, a)).toBe("selected"); expect(l.pick(1, b)).toBe("linked"); }
    expect(l.phase).toBe("clear");
    expect(l.results.filter((r) => r.correct)).toHaveLength(3);
    const round = l.round;
    l.update(cfg.roundClearMs);
    expect(l.phase).toBe("play");
    expect(l.round).toBe(round + 1);
    expect(new Set(l.left.map((c) => c.itemId)).size).toBe(3);
  });
  it("a wrong string costs a heart, marks the item as missed and ends the board at zero hearts", () => {
    const l = new ConnectLogic(items, cfg, S, createRng(4));
    const [a, b] = pairUp(l, 0);
    const wrongB = (b + 1) % 3;
    l.pick(0, a);
    expect(l.pick(1, wrongB)).toBe("wrong");
    expect(l.hearts).toBe(1);
    l.pick(0, a); l.pick(1, b);
    expect(l.results[0].correct).toBe(false);
    const [c, d] = pairUp(l, 1);
    l.pick(0, c); l.pick(1, (d + 1) % 3 === b ? (d + 2) % 3 : (d + 1) % 3);
    l.update(cfg.wrongFeedbackMs + 1);
    expect(l.isOver).toBe(true);
  });
  it("supports deselect, switching and ignores linked cards", () => {
    const l = new ConnectLogic(items, cfg, S, createRng(4));
    expect(l.pick(0, 0)).toBe("selected");
    expect(l.pick(0, 0)).toBe("deselected");
    expect(l.pick(0, 0)).toBe("selected");
    expect(l.pick(0, 1)).toBe("selected");
    expect(l.selected).toEqual({ side: 0, index: 1 });
    expect(l.pick(0, 9)).toBeNull();
  });
});

describe("thriller draw helpers", () => {
  it("draws a connected Bresenham line including both endpoints", () => {
    const pts = linePoints(0, 0, 5, 2);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts.at(-1)).toEqual([5, 2]);
    for (let i = 1; i < pts.length; i++) expect(Math.max(Math.abs(pts[i][0] - pts[i - 1][0]), Math.abs(pts[i][1] - pts[i - 1][1]))).toBe(1);
  });
});
