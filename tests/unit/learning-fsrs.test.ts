import { describe, expect, it } from "vitest";
import { isDue, newCardState, ratingFromResult, reviewCard, reviewResult } from "../../src/learning/fsrs";
import { seededRng, shuffled } from "../../src/learning/rng";

const T0 = new Date("2026-01-01T10:00:00Z");

describe("rating mapping", () => {
  it("maps wrong/slow/ok/fast", () => {
    expect(ratingFromResult({ correct: false, ms: 100 })).toBe("again");
    expect(ratingFromResult({ correct: true, ms: 9000 })).toBe("hard");
    expect(ratingFromResult({ correct: true, ms: 4000 })).toBe("good");
    expect(ratingFromResult({ correct: true, ms: 1000 })).toBe("easy");
  });
  it("uses config thresholds as inclusive bounds", () => {
    expect(ratingFromResult({ correct: true, ms: 6000 })).toBe("hard");
    expect(ratingFromResult({ correct: true, ms: 2000 })).toBe("easy");
  });
});

describe("reviewCard", () => {
  it("creates a serializable state from a first review", () => {
    const s = reviewCard(null, "good", T0);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    expect(Object.keys(s).sort()).toEqual(
      ["difficulty", "due", "elapsed_days", "last_review", "lapses", "reps", "scheduled_days", "stability", "state"].sort(),
    );
    expect(s.reps).toBe(1);
    expect(s.last_review).toBe(T0.toISOString());
    expect(new Date(s.due).getTime()).toBeGreaterThan(T0.getTime());
  });
  it("new card state is due immediately", () => {
    const s = newCardState(T0);
    expect(s.reps).toBe(0);
    expect(isDue(s, T0)).toBe(true);
  });
  it("Easy schedules further out than Again", () => {
    const easy = reviewCard(null, "easy", T0);
    const again = reviewCard(null, "again", T0);
    expect(new Date(easy.due).getTime()).toBeGreaterThan(new Date(again.due).getTime());
    expect(easy.stability).toBeGreaterThan(again.stability);
  });
  it("a lapse increments lapses after a review-state card fails", () => {
    let s = reviewCard(null, "easy", T0);
    const later = new Date(s.due);
    s = reviewCard(s, "good", later);
    const failAt = new Date(s.due);
    const failed = reviewCard(s, "again", failAt);
    expect(failed.lapses).toBe(1);
    expect(failed.stability).toBeLessThan(s.stability);
  });
  it("is deterministic with fuzz disabled", () => {
    expect(reviewCard(null, "good", T0)).toEqual(reviewCard(null, "good", T0));
  });
  it("reviewResult combines mapping and review", () => {
    expect(reviewResult(null, { correct: true, ms: 500 }, T0)).toEqual(reviewCard(null, "easy", T0));
  });
});

describe("rng", () => {
  it("is deterministic per seed and in [0,1)", () => {
    const a = seededRng(42);
    const b = seededRng(42);
    const seq = Array.from({ length: 5 }, () => a());
    expect(seq).toEqual(Array.from({ length: 5 }, () => b()));
    expect(seq.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(seededRng(43)()).not.toBe(seq[0]);
  });
  it("shuffled keeps elements and does not mutate", () => {
    const src = [1, 2, 3, 4, 5, 6];
    const out = shuffled(src, seededRng(1));
    expect(src).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(src);
  });
});
