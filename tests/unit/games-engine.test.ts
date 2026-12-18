import { describe, expect, it, vi } from "vitest";
import { ENGINE_CONFIG } from "../../src/games/config";
import { pickLocalVoice, createAudioPlayer } from "../../src/games/engine/audio";
import { clientToInternal, keyToAction, pointInRect } from "../../src/games/engine/input";
import {
  PixelBuffer, bayer, clampIndex, dithered, drawGrid, parseColor, shade,
} from "../../src/games/engine/pixelart";
import { createRng, shuffle } from "../../src/games/engine/rng";
import { GameRuntime } from "../../src/games/engine/runtime";
import { computeLayout } from "../../src/games/engine/scaling";
import { accuracy, applyAnswer, comboMultiplier, initialScore } from "../../src/games/engine/scoring";
import { CountdownTimer } from "../../src/games/engine/timer";
import type { GameInstance, GameResult } from "../../src/games/types";

const S = ENGINE_CONFIG.scoring;

describe("scoring", () => {
  it("awards base + speed bonus and builds a combo", () => {
    let st = initialScore();
    const first = applyAnswer(st, true, 1, S);
    expect(first.points).toBe(S.basePoints + S.speedBonusMax);
    st = first.state;
    const second = applyAnswer(st, true, 0, S);
    expect(second.points).toBe(Math.round(S.basePoints * comboMultiplier(1, S)));
    expect(second.state.combo).toBe(2);
    expect(second.state.bestCombo).toBe(2);
  });
  it("resets the combo on a wrong answer and never goes below zero", () => {
    const { state } = applyAnswer(applyAnswer(initialScore(), true, 1, S).state, false, 1, { ...S, wrongPenalty: 1000 });
    expect(state).toMatchObject({ combo: 0, score: 0, wrong: 1, bestCombo: 1 });
  });
  it("caps the multiplier and reports accuracy", () => {
    expect(comboMultiplier(1000, S)).toBe(S.comboMax);
    let st = initialScore();
    st = applyAnswer(st, true, 1, S).state;
    st = applyAnswer(st, false, 1, S).state;
    expect(accuracy(st)).toBe(0.5);
    expect(accuracy(initialScore())).toBe(0);
  });
});

describe("timer", () => {
  it("counts down, pauses and expires", () => {
    const t = new CountdownTimer(1000);
    t.tick(250);
    expect(t.remainingMs).toBe(750);
    expect(t.fraction).toBeCloseTo(0.75);
    t.pause(); t.tick(500);
    expect(t.remainingMs).toBe(750);
    t.resume(); t.tick(5000);
    expect(t.expired).toBe(true);
    expect(t.remainingMs).toBe(0);
    expect(t.elapsedMs).toBe(1000);
  });
  it("rounds remaining seconds up and ignores negative ticks", () => {
    const t = new CountdownTimer(3000);
    t.tick(-50); t.tick(1);
    expect(t.remainingSec).toBe(3);
    t.tick(2000);
    expect(t.remainingSec).toBe(1);
  });
});

describe("scaling", () => {
  it("uses an integer scale and picks orientation from the container", () => {
    const l = computeLayout(1000, 600, ENGINE_CONFIG);
    expect(l).toMatchObject({ portrait: false, width: 320, height: 180, scale: 3, cssWidth: 960, cssHeight: 540 });
    const p = computeLayout(400, 900, ENGINE_CONFIG);
    expect(p).toMatchObject({ portrait: true, width: 180, height: 320, scale: 2 });
  });
  it("caps the scale and falls back to fractional below 1x", () => {
    expect(computeLayout(9000, 9000, ENGINE_CONFIG).scale).toBe(ENGINE_CONFIG.maxScale);
    expect(computeLayout(160, 90, ENGINE_CONFIG).scale).toBeCloseTo(0.5);
  });
});

describe("input", () => {
  it("maps keys to unified actions", () => {
    expect(keyToAction("2")).toEqual({ type: "select", index: 1 });
    expect(keyToAction("ArrowLeft")).toEqual({ type: "move", dx: -1, dy: 0 });
    expect(keyToAction("Enter")).toEqual({ type: "confirm" });
    expect(keyToAction("Escape")).toEqual({ type: "pause" });
    expect(keyToAction("Ä")).toEqual({ type: "char", char: "ä" });
    expect(keyToAction("Shift")).toBeNull();
  });
  it("maps client coordinates to internal ones and hit-tests", () => {
    const p = clientToInternal({ left: 10, top: 20, width: 640, height: 360 }, 320, 180, 330, 200);
    expect(p).toEqual({ x: 160, y: 90 });
    expect(pointInRect(p, { x: 150, y: 80, w: 20, h: 20 })).toBe(true);
    expect(pointInRect(p, { x: 0, y: 0, w: 10, h: 10 })).toBe(false);
  });
});

describe("audio", () => {
  const voices = [
    { name: "net", lang: "de-DE", localService: false },
    { name: "loc-en", lang: "en-US", localService: true },
    { name: "loc-de", lang: "de_DE", localService: true },
  ];
  it("only ever picks on-device voices", () => {
    expect(pickLocalVoice(voices, "de-DE")?.name).toBe("loc-de");
    expect(pickLocalVoice(voices, "de")?.name).toBe("loc-de");
    expect(pickLocalVoice([voices[0]], "de")).toBeNull();
  });
  it("falls back to local speech when the file fails, and to silence without a local voice", async () => {
    const speak = vi.fn();
    const synth = { getVoices: () => voices, speak, cancel: vi.fn() } as unknown as SpeechSynthesis;
    const player = createAudioPlayer({}, {
      synth, loadClip: async (u) => u, createAudio: () => ({ play: () => Promise.reject(new Error("404")), pause: vi.fn() }) as unknown as HTMLAudioElement,
      createUtterance: (t) => ({ text: t }) as SpeechSynthesisUtterance,
    });
    expect(await player.play({ url: "x.ogg", text: "Apfel", lang: "de" })).toBe("speech");
    expect(speak).toHaveBeenCalledTimes(1);
    expect(await player.play({ text: "apple", lang: "fr" })).toBe("none");
    player.setEnabled(false);
    expect(await player.play({ text: "Apfel", lang: "de" })).toBe("none");
  });
  it("plays the static file when available", async () => {
    const player = createAudioPlayer({}, { synth: null, loadClip: async (u) => u, createAudio: () => ({ play: () => Promise.resolve(), pause: vi.fn() }) as unknown as HTMLAudioElement });
    expect(await player.play({ url: "a.ogg", lang: "de" })).toBe("file");
  });
});

describe("rng", () => {
  it("is deterministic and shuffle keeps the elements", () => {
    expect(createRng(7)()).toBe(createRng(7)());
    const out = shuffle([1, 2, 3, 4, 5], createRng(3));
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("pixelart", () => {
  it("parses colours and dithers deterministically", () => {
    expect(parseColor("#ff000080")).toEqual([255, 0, 0, 128]);
    expect(() => parseColor("red")).toThrow();
    expect(bayer(0, 0)).toBe(-0.5);
    expect(clampIndex(9.9, 4)).toBe(3);
    expect(clampIndex(-3, 4)).toBe(0);
    expect(dithered(0, ["a", "b"], 0, 0)).toBe("a");
  });
  it("draws grids with transparency", () => {
    const b = drawGrid(["ab", ".a"], { a: "#ff0000", b: "#00ff00" });
    expect([b.width, b.height, b.opaqueCount()]).toEqual([2, 2, 3]);
    expect(b.get(1, 0)).toEqual([0, 255, 0, 255]);
    expect(b.get(0, 1)[3]).toBe(0);
  });
  it("shades a shape with a 1px outline, lighter toward the top-left", () => {
    const b = new PixelBuffer(24, 24);
    const ramp = ["#000010", "#404050", "#a0a0b0", "#ffffff"];
    shade(b, 2, 2, 20, 20, ramp, false, "#160c10");
    expect(b.get(1, 1)[3]).toBe(0); // diagonal corner has no inside 4-neighbour, so no outline pixel
    expect(b.get(1, 10)).toEqual([...parseColor("#160c10")]);
    const lum = (x: number, y: number) => b.get(x, y).slice(0, 3).reduce((a, c) => a + c, 0);
    let tl = 0, br = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { tl += lum(3 + i, 3 + j); br += lum(15 + i, 15 + j); }
    expect(tl).toBeGreaterThan(br);
    const e = new PixelBuffer(16, 16);
    shade(e, 2, 2, 12, 12, ramp, true);
    expect(e.get(2, 2)[3]).toBe(0); // ellipse corner left empty
    expect(e.get(8, 8)[3]).toBe(255);
  });
});

describe("runtime", () => {
  function setup() {
    const calls = { start: 0, updates: [] as boolean[], handled: 0, over: false };
    const instance = {
      view: {}, start: () => { calls.start++; }, update: (_d: number, a: boolean) => { calls.updates.push(a); },
      handle: () => { calls.handled++; }, isOver: () => calls.over, result: () => ({ gameId: "x", itemResults: [], score: 5 }), destroy: vi.fn(),
    } as unknown as GameInstance;
    const results: GameResult[] = [];
    const timer = new CountdownTimer(1000);
    const rt = new GameRuntime({ gameId: "g", instance, timer, countdownMs: 3000, maxFrameMs: 100, onResult: (r) => results.push(r) });
    return { calls, rt, results, timer };
  }
  it("counts down, runs, then emits exactly one result when time expires", () => {
    const { calls, rt, results } = setup();
    for (let i = 0; i < 30; i++) rt.tick(100);
    expect(rt.current).toBe("running");
    expect(calls.start).toBe(1);
    expect(calls.updates.slice(0, 30).every((a) => a === false)).toBe(true);
    for (let i = 0; i < 20; i++) rt.tick(100);
    expect(rt.current).toBe("finished");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ gameId: "g", score: 5, durationMs: 1000 });
    rt.tick(100);
    expect(results).toHaveLength(1);
  });
  it("pauses (no ticks, no input) and resumes; clamps long frames", () => {
    const { calls, rt, timer } = setup();
    for (let i = 0; i < 30; i++) rt.tick(100);
    rt.input({ type: "select", index: 0 });
    rt.input({ type: "pause" });
    expect(rt.current).toBe("paused");
    rt.tick(100); rt.input({ type: "select", index: 0 });
    expect(calls.handled).toBe(1);
    expect(timer.remainingMs).toBe(1000);
    rt.input({ type: "pause" });
    rt.tick(60000); // tab was hidden for a minute
    expect(timer.remainingMs).toBe(900);
  });
  it("ends early when the game says it is over", () => {
    const { calls, rt, results } = setup();
    for (let i = 0; i < 31; i++) rt.tick(100);
    calls.over = true;
    rt.tick(16);
    expect(results).toHaveLength(1);
  });
});
