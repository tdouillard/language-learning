import { describe, expect, it } from "vitest";
import { hasSeenLearn, markLearnSeen, seenLessons } from "../../src/pages/play/learnSeen";

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe("learn seen", () => {
  it("remembers per user and per lesson, and marks once", () => {
    const store = memory();
    expect(hasSeenLearn("u1", "de.u1.l1", store)).toBe(false);
    markLearnSeen("u1", "de.u1.l1", store);
    markLearnSeen("u1", "de.u1.l1", store);
    expect(seenLessons("u1", store)).toEqual(["de.u1.l1"]);
    expect(hasSeenLearn("u1", "de.u1.l2", store)).toBe(false);
    expect(hasSeenLearn("u2", "de.u1.l1", store)).toBe(false);
  });

  it("survives a broken or missing store", () => {
    expect(seenLessons("u", { getItem: () => "{oops", setItem: () => undefined })).toEqual([]);
    expect(() => markLearnSeen("u", "l", { getItem: () => null, setItem: () => { throw new Error("full"); } })).not.toThrow();
    expect(hasSeenLearn("u", "l", null)).toBe(false);
  });
});
