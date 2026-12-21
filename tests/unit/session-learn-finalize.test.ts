// @vitest-environment node
import { describe, expect, it } from "vitest";
import { reviewCard } from "../../src/learning/fsrs";
import type { GameResult } from "../../src/games/types";
import { finalizeSession } from "../../src/session/machine";
import cfg from "../../src/session/session.config.json";
import { noLearn } from "../../src/session/types";
import type { LearnOutcome, SessionPlan } from "../../src/session/types";

const now = new Date("2026-01-10T10:00:00Z");
const later = new Date("2026-01-13T10:00:00Z");
const plan: SessionPlan = { lessonId: "de.u1.l1", plannedIds: [], newIds: [], games: [], mode: "recommended" };
const known = reviewCard(null, "good", now);
const game = (itemResults: GameResult["itemResults"]): GameResult => ({ gameId: "order-up", score: 100, durationMs: 60000, itemResults });
const check = (correct: boolean, ms: number) => ({ itemId: "food.apple#learn-article", correct, ms });
/** The target language's word ids: food.apple is a word; grammar and dialogue cards are not. */
const words = new Set(["food.apple", "food.milk"]);

describe("Learn step effects on finalize", () => {
  it("a shown word that was never seen gets a first review at the configured intro rating", () => {
    const r = finalizeSession({}, plan, [], now, later, { shown: ["food.apple"], checks: [] }, words);
    expect(r.updatedStates["food.apple"]).toEqual(reviewCard(null, "hard", later));
    expect(r.summary.newWordIds).toEqual(["food.apple"]);
  });

  it("a correct check improves the card it tests (stability up, due later than a wrong answer)", () => {
    const right = finalizeSession({ "food.apple": known }, plan, [], now, later, { shown: [], checks: [check(true, 900)] }, words);
    const wrong = finalizeSession({ "food.apple": known }, plan, [], now, later, { shown: [], checks: [check(false, 900)] }, words);
    expect(right.updatedStates["food.apple"].stability).toBeGreaterThan(known.stability);
    expect(right.updatedStates["food.apple"].reps).toBe(known.reps + 1);
    expect(new Date(right.updatedStates["food.apple"].due).getTime()).toBeGreaterThan(new Date(wrong.updatedStates["food.apple"].due).getTime());
    expect(right.summary).toMatchObject({ correct: 1, total: 1, newWords: 0 });
  });

  it("a skipped Learn step changes nothing and counts nothing", () => {
    const fresh = finalizeSession({}, plan, [], now, later, noLearn, words);
    expect(fresh.updatedStates).toEqual({});
    expect(fresh.summary).toMatchObject({ newWords: 0, total: 0, xp: 0 });
    const known2 = finalizeSession({ "food.apple": known }, plan, [], now, later, noLearn, words);
    expect(known2.updatedStates).toEqual({});
  });

  it("a word shown and then played in a game is a new word once, and gets both reviews in order", () => {
    const learn: LearnOutcome = { shown: ["food.apple"], checks: [] };
    const r = finalizeSession({}, plan, [game([{ itemId: "food.apple#listen", correct: true, ms: 1500 }])], now, later, learn, words);
    expect(r.summary.newWords).toBe(1);
    expect(r.summary.newWordIds).toEqual(["food.apple"]);
    expect(r.updatedStates["food.apple"].reps).toBe(2);
  });

  it("a word shown and answered in its check is a new word once, and the check's rating replaces the intro rating", () => {
    const r = finalizeSession({}, plan, [], now, later, { shown: ["food.apple"], checks: [check(true, 900)] }, words);
    expect(r.summary.newWords).toBe(1);
    expect(r.updatedStates["food.apple"]).toEqual(reviewCard(null, "easy", later));
  });

  it("a shown word the learner already knows is neither re-reviewed nor counted as new", () => {
    const r = finalizeSession({ "food.apple": known }, plan, [], now, later, { shown: ["food.apple"], checks: [] }, words);
    expect(r.updatedStates).toEqual({});
    expect(r.summary.newWords).toBe(0);
  });
});

describe("grammar and dialogue cards in the summary", () => {
  const GRAMMAR = "nl.past.simple#seq-0-0";
  const DIALOGUE = "nl.u3.d1#dlg-order-0";

  it("count for accuracy, total and FSRS, but are not new words", () => {
    const items = [
      { itemId: GRAMMAR, correct: true, ms: 1500 },
      { itemId: DIALOGUE, correct: true, ms: 1500 },
    ];
    const r = finalizeSession({}, plan, [game(items)], now, later, noLearn, words);
    expect(r.summary).toMatchObject({ newWords: 0, newWordIds: [], correct: 2, total: 2, accuracy: 1 });
    expect(r.summary.xp).toBe(2 * cfg.xpPerCorrect + cfg.xpPerGame);
    expect(Object.keys(r.updatedStates).sort()).toEqual(["nl.past.simple", "nl.u3.d1"]);
  });

  it("a grammar card answered alongside a shown word leaves the new-word list to the word", () => {
    const learn: LearnOutcome = { shown: ["food.apple"], checks: [] };
    const r = finalizeSession({}, plan, [game([{ itemId: GRAMMAR, correct: true, ms: 1500 }])], now, later, learn, words);
    expect(r.summary.newWordIds).toEqual(["food.apple"]);
    expect(r.summary.newWords).toBe(1);
  });
});
