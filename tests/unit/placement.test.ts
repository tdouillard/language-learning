import { describe, expect, it } from "vitest";
import { learningConfig } from "../../src/learning/config";
import { lessonLevel, lessonsBelowLevel, masteredStates } from "../../src/learning/placement";
import type { CardState } from "../../src/learning/types";
import { hasSeenIntro, markIntroSeen, seenGames } from "../../src/pages/play/introSeen";

const cefr = { a: "A1", b: "A1", c: "A2", d: "B1" };
const lessons = [
  { id: "l1", conceptIds: ["a", "b"] },
  { id: "l2", conceptIds: ["a", "c"] },
  { id: "l3", conceptIds: ["d"] },
  { id: "empty", conceptIds: [] },
];
const known = (stability: number): CardState => ({
  due: "2030-01-01T00:00:00.000Z", stability, difficulty: 3, elapsed_days: 0, scheduled_days: 5, reps: 4, lapses: 1, state: 2, last_review: null,
});
const now = new Date("2026-01-01T00:00:00.000Z");

describe("placement", () => {
  it("lesson level is the highest CEFR among its words", () => {
    expect(lessonLevel(lessons[1], cefr)).toBe(2);
  });

  it("offers only lessons strictly below the measured level", () => {
    expect(lessonsBelowLevel(lessons, cefr, "A0", {}).map((l) => l.id)).toEqual([]);
    expect(lessonsBelowLevel(lessons, cefr, "A1", {}).map((l) => l.id)).toEqual([]);
    expect(lessonsBelowLevel(lessons, cefr, "A2", {}).map((l) => l.id)).toEqual(["l1"]);
    expect(lessonsBelowLevel(lessons, cefr, "B1", {}).map((l) => l.id)).toEqual(["l1", "l2"]);
  });

  it("skips lessons already fully mastered", () => {
    const days = learningConfig.mastery.stabilityDays;
    expect(lessonsBelowLevel(lessons, cefr, "A2", { a: known(days), b: known(days + 1) })).toEqual([]);
  });

  it("marks words as mastered with a review state, keeping history and leaving mastered words alone", () => {
    const days = learningConfig.mastery.stabilityDays;
    const out = masteredStates(["a", "b", "b"], { a: known(1), b: known(days) }, now);
    expect(Object.keys(out)).toEqual(["a"]);
    expect(out.a).toMatchObject({ stability: days, state: 2, reps: 4, lapses: 1, last_review: now.toISOString() });
    expect(new Date(out.a.due).getTime()).toBe(now.getTime() + days * 86_400_000);
  });
});

describe("intro seen", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  it("remembers per user and per game", () => {
    const store = memory();
    expect(hasSeenIntro("u1", "order-up", store)).toBe(false);
    markIntroSeen("u1", "order-up", store);
    markIntroSeen("u1", "order-up", store);
    expect(seenGames("u1", store)).toEqual(["order-up"]);
    expect(hasSeenIntro("u1", "chop-chop", store)).toBe(false);
    expect(hasSeenIntro("u2", "order-up", store)).toBe(false);
  });

  it("survives a broken or missing store", () => {
    expect(seenGames("u", { getItem: () => "{oops", setItem: () => undefined })).toEqual([]);
    expect(() => markIntroSeen("u", "g", { getItem: () => null, setItem: () => { throw new Error("full"); } })).not.toThrow();
    expect(hasSeenIntro("u", "g", null)).toBe(false);
  });
});
