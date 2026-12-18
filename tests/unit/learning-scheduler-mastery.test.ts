import { describe, expect, it } from "vitest";
import { reviewCard } from "../../src/learning/fsrs";
import { currentLesson, lessonMastery, unlockedLessons } from "../../src/learning/mastery";
import { seededRng } from "../../src/learning/rng";
import { buildSessionPlan } from "../../src/learning/scheduler";
import type { CardState } from "../../src/learning/types";

const NOW = new Date("2026-03-01T12:00:00Z");
const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

function dueState(daysAgo: number): CardState {
  const base = reviewCard(null, "good", new Date(NOW.getTime() - 30 * 86400000));
  return { ...base, due: new Date(NOW.getTime() - daysAgo * 86400000).toISOString() };
}
function futureState(): CardState {
  return { ...dueState(0), due: new Date(NOW.getTime() + 5 * 86400000).toISOString() };
}

describe("buildSessionPlan", () => {
  it("mixes due reviews and new items by ratio (size 20, 30% new)", () => {
    const states: Record<string, CardState> = {};
    for (const id of ids("r", 30)) states[id] = dueState(1);
    const plan = buildSessionPlan({ states, lessonItemIds: ids("n", 30), now: NOW, rng: seededRng(1) });
    expect(plan).toHaveLength(20);
    expect(plan.filter((p) => p.kind === "new")).toHaveLength(6);
    expect(plan.filter((p) => p.kind === "review")).toHaveLength(14);
  });
  it("is deterministic for a seed and varies across seeds", () => {
    const args = { states: {}, lessonItemIds: ids("n", 30), now: NOW };
    const a = buildSessionPlan({ ...args, rng: seededRng(5) });
    const b = buildSessionPlan({ ...args, rng: seededRng(5) });
    const c = buildSessionPlan({ ...args, rng: seededRng(6) });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it("backfills with new items (capped by maxNew) when few reviews are due", () => {
    const plan = buildSessionPlan({ states: { r0: dueState(1) }, lessonItemIds: ids("n", 30), now: NOW, rng: seededRng(1) });
    expect(plan.filter((p) => p.kind === "review")).toHaveLength(1);
    expect(plan.filter((p) => p.kind === "new")).toHaveLength(10);
  });
  it("backfills with reviews when the lesson has few new items", () => {
    const states: Record<string, CardState> = {};
    for (const id of ids("r", 30)) states[id] = dueState(1);
    const plan = buildSessionPlan({ states, lessonItemIds: ["n0"], now: NOW, rng: seededRng(1) });
    expect(plan).toHaveLength(20);
    expect(plan.filter((p) => p.kind === "new")).toHaveLength(1);
  });
  it("skips non-due items, never repeats ids, and takes the most overdue first", () => {
    const states: Record<string, CardState> = { future: futureState(), old: dueState(10), recent: dueState(1) };
    const plan = buildSessionPlan({ states, lessonItemIds: [], now: NOW, rng: seededRng(1), size: 1 });
    expect(plan).toEqual([{ itemId: "old", kind: "review" }]);
    const full = buildSessionPlan({ states, lessonItemIds: ["future", "x"], now: NOW, rng: seededRng(1) });
    expect(full.map((p) => p.itemId).sort()).toEqual(["old", "recent", "x"]);
  });
  it("returns empty when nothing is available", () => {
    expect(buildSessionPlan({ states: {}, lessonItemIds: [], now: NOW, rng: seededRng(1) })).toEqual([]);
  });
});

describe("mastery", () => {
  const items = ids("i", 5);
  const strong = (s: number): CardState => ({ ...dueState(0), stability: s });
  it("counts items at or above the stability threshold", () => {
    const states = { i0: strong(7), i1: strong(20), i2: strong(6.9) };
    expect(lessonMastery(items, states)).toBeCloseTo(2 / 5);
  });
  it("is 0 for empty lessons or unseen items", () => {
    expect(lessonMastery([], {})).toBe(0);
    expect(lessonMastery(items, {})).toBe(0);
  });
  const lessons = [
    { id: "l1", after: null },
    { id: "l2", after: "l1" },
    { id: "l3", after: "l2" },
  ];
  it("unlocks the next lesson at the threshold (0.8)", () => {
    expect(unlockedLessons(lessons, { l1: 0.79 })).toEqual(["l1"]);
    expect(unlockedLessons(lessons, { l1: 0.8 })).toEqual(["l1", "l2"]);
    expect(unlockedLessons(lessons, { l1: 1, l2: 1 })).toEqual(["l1", "l2", "l3"]);
  });
  it("finds the current lesson", () => {
    expect(currentLesson(lessons, {})).toBe("l1");
    expect(currentLesson(lessons, { l1: 0.9 })).toBe("l2");
    expect(currentLesson(lessons, { l1: 1, l2: 1, l3: 1 })).toBeNull();
  });
});
