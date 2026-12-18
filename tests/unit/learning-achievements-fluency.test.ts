import { describe, expect, it } from "vitest";
import { isConditionMet, newlyUnlocked, statValue } from "../../src/learning/achievements";
import type { AchievementDef, Stats } from "../../src/learning/achievements";
import { cefrFor, computeResult, isComplete, nextSkill, recordAnswer, skillScore, startTest } from "../../src/learning/fluency";
import type { FluencyState } from "../../src/learning/fluency";
import { learningConfig } from "../../src/learning/config";

const cfg = learningConfig.fluency;
const stat = (o: Partial<Stats["perLang"][string]>) => ({
  wordsLearned: 0,
  sessions: 0,
  streakDays: 0,
  gamesPlayed: 0,
  perfectGames: 0,
  ...o,
});

describe("achievements", () => {
  const stats: Stats = { perLang: { de: stat({ wordsLearned: 60, streakDays: 3, sessions: 4 }), nl: stat({ wordsLearned: 50, streakDays: 5 }) } };
  it("sums across languages for '*' / omitted lang, except streaks (max)", () => {
    expect(statValue(stats, { type: "words_learned", count: 1 })).toBe(110);
    expect(statValue(stats, { type: "words_learned", count: 1, lang: "*" })).toBe(110);
    expect(statValue(stats, { type: "streak_days", count: 1 })).toBe(5);
  });
  it("scopes to one language", () => {
    expect(isConditionMet(stats, { type: "words_learned", count: 100, lang: "de" })).toBe(false);
    expect(isConditionMet(stats, { type: "words_learned", count: 60, lang: "de" })).toBe(true);
    expect(isConditionMet(stats, { type: "sessions", count: 1, lang: "fr" })).toBe(false);
  });
  const defs: AchievementDef[] = [
    { id: "w100", condition: { type: "words_learned", count: 100 } },
    { id: "s5", condition: { type: "sessions", count: 5 } },
    { id: "st5", condition: { type: "streak_days", count: 5 } },
    { id: "g1", condition: { type: "games_played", count: 1 } },
    { id: "p1", condition: { type: "perfect_game", count: 1 } },
  ];
  it("returns only newly unlocked ids", () => {
    expect(newlyUnlocked(defs, stats, [])).toEqual(["w100", "st5"]);
    expect(newlyUnlocked(defs, stats, ["w100"])).toEqual(["st5"]);
    expect(newlyUnlocked(defs, stats, new Set(["w100", "st5"]))).toEqual([]);
  });
  it("handles perfect_game and games_played", () => {
    const s: Stats = { perLang: { en: stat({ perfectGames: 1, gamesPlayed: 3 }) } };
    expect(newlyUnlocked(defs, s, [])).toEqual(["g1", "p1"]);
  });
  it("handles empty stats", () => {
    expect(newlyUnlocked(defs, { perLang: {} }, [])).toEqual([]);
  });
});

function run(state: FluencyState, skill: string, answers: boolean[], feature?: string): FluencyState {
  return answers.reduce((s, ok) => recordAnswer(s, skill, ok, feature, cfg), state);
}

describe("fluency staircase", () => {
  it("moves up on correct and down on wrong, clamped", () => {
    let s = startTest(["vocab"], cfg);
    expect(s.skills.vocab.level).toBe(cfg.startLevel);
    s = recordAnswer(s, "vocab", true);
    expect(s.skills.vocab.level).toBe(cfg.startLevel + cfg.upStep);
    s = run(s, "vocab", Array(10).fill(true));
    expect(s.skills.vocab.level).toBe(cfg.maxLevel);
    s = run(s, "vocab", Array(20).fill(false));
    expect(s.skills.vocab.level).toBe(0);
  });
  it("records the level each answer was asked at and does not mutate", () => {
    const s0 = startTest(["vocab"], cfg);
    const s1 = recordAnswer(s0, "vocab", true);
    expect(s0.skills.vocab.answers).toHaveLength(0);
    expect(s1.skills.vocab.answers[0]).toEqual({ level: cfg.startLevel, correct: true });
  });
  it("rejects unknown skills", () => {
    expect(() => recordAnswer(startTest(["a"], cfg), "b", true)).toThrow();
  });
  it("round-robins skills until each has its quota", () => {
    let s = startTest(["a", "b"], cfg);
    const order: string[] = [];
    while (!isComplete(s, cfg)) {
      const k = nextSkill(s, cfg)!;
      order.push(k);
      s = recordAnswer(s, k, true);
    }
    expect(order.slice(0, 4)).toEqual(["a", "b", "a", "b"]);
    expect(order).toHaveLength(cfg.itemsPerSkill * 2);
    expect(nextSkill(s, cfg)).toBeNull();
  });
});

describe("fluency scoring", () => {
  it("all correct → top score; all wrong → bottom score", () => {
    const s = run(startTest(["a", "b"], cfg), "a", Array(cfg.itemsPerSkill).fill(true));
    const w = run(s, "b", Array(cfg.itemsPerSkill).fill(false));
    const r = computeResult(w, cfg);
    expect(r.scores.a!).toBeGreaterThanOrEqual(85);
    expect(r.scores.b!).toBeLessThanOrEqual(20);
    expect(r.focus[0]).toMatchObject({ kind: "skill", key: "b" });
  });
  it("scores are 0-100 and null for unanswered skills (excluded from overall)", () => {
    const s = run(startTest(["a", "b"], cfg), "a", [true, true, false]);
    const r = computeResult(s, cfg);
    expect(r.scores.b).toBeNull();
    expect(skillScore(s.skills.a, cfg)).toBe(r.scores.a);
    expect(r.overall).toBe(r.scores.a);
    expect(r.scores.a!).toBeGreaterThanOrEqual(0);
    expect(r.scores.a!).toBeLessThanOrEqual(100);
  });
  it("empty test is A0 / 0", () => {
    const r = computeResult(startTest(["a"], cfg), cfg);
    expect(r).toMatchObject({ overall: 0, cefr: "A0", focus: [] });
  });
  it("maps CEFR via config thresholds", () => {
    expect(cefrFor(0, cfg)).toBe("A0");
    expect(cefrFor(19, cfg)).toBe("A0");
    expect(cefrFor(20, cfg)).toBe("A1");
    expect(cefrFor(45, cfg)).toBe("A2");
    expect(cefrFor(65, cfg)).toBe("B1");
    expect(cefrFor(100, cfg)).toBe("B2");
  });
  it("focus lists the weakest 3 skills/features, with features needing enough answers", () => {
    let s = startTest(["vocab", "grammar", "listening", "reading"], cfg);
    s = run(s, "vocab", [true, true, true]);
    s = run(s, "grammar", [false, true, false, false], "de.dative");
    s = run(s, "listening", [true, true]);
    s = run(s, "reading", [true], "once-only");
    const r = computeResult(s, cfg);
    expect(r.focus).toHaveLength(cfg.focusCount);
    expect(r.focus.map((f) => f.score)).toEqual([...r.focus.map((f) => f.score)].sort((a, b) => a - b));
    expect(r.focus.some((f) => f.key === "once-only")).toBe(false);
    expect(r.focus).toContainEqual({ kind: "feature", key: "de.dative", score: 25 });
    expect(r.focus[0]).toMatchObject({ kind: "skill", key: "grammar" });
  });
  it("is deterministic", () => {
    const build = () => run(startTest(["a", "b"], cfg), "a", [true, false, true, true]);
    expect(computeResult(build(), cfg)).toEqual(computeResult(build(), cfg));
  });
});
