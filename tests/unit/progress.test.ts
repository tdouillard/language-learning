import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { AchievementsFileSchema } from "../../src/content/schemas";
import type { Achievement, Concept, LanguageBundle } from "../../src/content/types";
import { newlyUnlocked, type Stats } from "../../src/learning/achievements";
import { learningConfig } from "../../src/learning/config";
import type { GameMeta } from "../../src/games/types";
import type { GameResultRow, SessionRow } from "../../src/services/schemas";
import { lessonPath, lessonsOf } from "../../src/session/plan";
import {
  achievementViews, articleOf, buildStats, filterVocab, ALL_FILTER, gameStats, isLearned, latestCefr, streakDays, toDefs, totalMinutes, vocabulary,
} from "../../src/pages/progress/derive";

const STABLE = learningConfig.mastery.stabilityDays;
const card = (id: string, stability: number, reps = 1) => ({
  item_id: id, due: "2026-01-01T00:00:00Z", stability, difficulty: 5, elapsed_days: 0, scheduled_days: 1, reps, lapses: 0, state: 2, last_review: null,
});
const session = (id: string, started: string, ended: string | null = null): SessionRow => ({ id, course_id: "c1", started_at: started, ended_at: ended, xp: 10, mode: "recommended" });
const result = (id: string, sessionId: string, gameId: string, score: number, accuracy: number): GameResultRow => ({
  id, session_id: sessionId, game_id: gameId, score, accuracy, duration_ms: 1000, item_results: [], created_at: "2026-01-01T00:00:00Z",
});

const concepts: Concept[] = ["a", "b", "c"].map((id) => ({ id, pos: "noun", tags: id === "c" ? ["x"] : ["food"], cefr: "A1" as const }));
const de: LanguageBundle = {
  language: {
    code: "de", name: { en: "German" }, script: "latin", tts: {},
    features: { gender: { values: ["m", "f", "n"], appliesTo: ["noun"], display: "article" } },
    articles: { definite: { m: { nom: "der", acc: "den" }, f: { nom: "die" }, n: { nom: "das" } } },
  },
  lexicon: [
    { concept: "a", lemma: "Apfel", features: { gender: "m" }, forms: {}, examples: [], audio: "auto" },
    { concept: "b", lemma: "Brot", features: { gender: "n" }, forms: {}, examples: [] },
    { concept: "c", lemma: "Katze", features: { gender: "f" }, forms: {}, examples: [] },
  ],
  grammar: [],
  dialogues: [],
  curriculum: { units: [{ id: "u1", cefr: "A1", title: { en: "U" }, lessons: [
    { id: "l1", concepts: ["a", "b"], grammar: [], unlock: { after: null } },
    { id: "l2", concepts: ["c"], grammar: [], unlock: { after: "l1" } },
  ] }] },
};

describe("learned words", () => {
  it("is stability-based", () => {
    expect(isLearned(card("a", STABLE))).toBe(true);
    expect(isLearned(card("a", STABLE - 0.1))).toBe(false);
    expect(isLearned(undefined)).toBe(false);
  });
});

describe("streak and time", () => {
  const today = new Date(2026, 5, 10, 15);
  const at = (d: number) => new Date(2026, 5, d, 9).toISOString();
  it("counts consecutive days ending today or yesterday", () => {
    expect(streakDays([session("1", at(10)), session("2", at(9)), session("3", at(8)), session("4", at(5))], today)).toBe(3);
    expect(streakDays([session("1", at(9)), session("2", at(8))], today)).toBe(2);
    expect(streakDays([session("1", at(7))], today)).toBe(0);
    expect(streakDays([], today)).toBe(0);
  });
  it("sums finished session minutes", () => {
    const s = [session("1", "2026-06-10T10:00:00Z", "2026-06-10T10:10:00Z"), session("2", "2026-06-10T11:00:00Z", null)];
    expect(totalMinutes(s)).toBe(10);
  });
  it("takes the CEFR of the latest test", () => {
    const row = (taken_at: string, cefr: string) => ({ id: taken_at, course_id: "c1", taken_at, scores: {}, cefr, focus: [] });
    expect(latestCefr([row("2026-01-01", "A1"), row("2026-03-01", "A2")])).toBe("A2");
    expect(latestCefr([])).toBeNull();
  });
});

describe("vocabulary statuses", () => {
  const path_ = (states: ReturnType<typeof card>[]) =>
    lessonPath(lessonsOf(de, concepts), Object.fromEntries(states.map((s) => [s.item_id, s])));
  it("locks words of lessons that are not unlocked yet", () => {
    const rows = vocabulary(de, concepts, [], path_([]));
    expect(rows.map((r) => r.status)).toEqual(["new", "new", "locked"]);
  });
  it("learned / learning, and the next lesson opens once the first is mastered", () => {
    const states = [card("a", STABLE), card("b", STABLE)];
    expect(vocabulary(de, concepts, states, path_(states)).map((r) => r.status)).toEqual(["learned", "learned", "new"]);
    const mixed = [card("a", STABLE), card("b", 1)];
    expect(vocabulary(de, concepts, mixed, path_(mixed)).map((r) => r.status)).toEqual(["learned", "learning", "locked"]);
  });
  it("shows the article from the language features and filters", () => {
    const rows = vocabulary(de, concepts, [], path_([]));
    expect(rows.map((r) => r.article)).toEqual(["der", "das", "die"]);
    expect(articleOf({ ...de.lexicon[0], features: {} }, de.language)).toBeNull();
    expect(filterVocab(rows, { ...ALL_FILTER, status: "locked" }).map((r) => r.lemma)).toEqual(["Katze"]);
    expect(filterVocab(rows, { ...ALL_FILTER, tag: "food" })).toHaveLength(2);
    expect(filterVocab(rows, { ...ALL_FILTER, cefr: "B1" })).toHaveLength(0);
  });
});

describe("lesson path", () => {
  it("marks done / current / locked with mastery", () => {
    const s = [card("a", STABLE), card("b", STABLE)];
    const p = lessonPath(lessonsOf(de, concepts), Object.fromEntries(s.map((x) => [x.item_id, x])));
    expect(p.map((x) => x.status)).toEqual(["done", "current"]);
    expect(p[0].mastery).toBe(1);
    expect(lessonPath(lessonsOf(de, concepts), {}).map((x) => x.status)).toEqual(["current", "locked"]);
  });
});

describe("games", () => {
  const meta = (id: string) => ({ id, titleKey: `games.${id}.title` }) as GameMeta;
  it("aggregates plays, best score and accuracy; never-played games stay at zero", () => {
    const res = [result("r1", "s1", "g1", 40, 1), result("r2", "s1", "g1", 70, 0.5), result("r3", "other", "g1", 999, 1)];
    const [g1, g2] = gameStats([meta("g1"), meta("g2")], res, new Set(["s1"]));
    expect(g1).toMatchObject({ plays: 2, bestScore: 70, accuracy: 0.75 });
    expect(g2).toMatchObject({ plays: 0, bestScore: 0, accuracy: 0 });
  });
});

describe("achievements", () => {
  const list: Achievement[] = [
    { id: "w2", icon: "x", condition: { type: "words_learned", count: 2 } },
    { id: "perfect", icon: "x", condition: { type: "perfect_game", count: 1 } },
    { id: "de3", icon: "x", condition: { type: "words_learned", count: 3, lang: "de" } },
    { id: "odd", icon: "x", condition: { type: "mystery", count: 1 } },
  ];
  const sessions = [session("s1", "2026-06-10T10:00:00Z")];
  const stats: Stats = buildStats(
    [{ lang: "de", courseId: "c1", states: [card("a", STABLE), card("b", STABLE), card("c", 1)] as never, sessions }],
    [result("r1", "s1", "g1", 10, 1)],
    new Date("2026-06-10T12:00:00Z"),
  );
  it("derives per-language stats", () => {
    expect(stats.perLang.de).toMatchObject({ wordsLearned: 2, sessions: 1, gamesPlayed: 1, perfectGames: 1, streakDays: 1 });
  });
  it("evaluates conditions and ignores unknown types", () => {
    expect(toDefs(list).map((d) => d.id)).toEqual(["w2", "perfect", "de3"]);
    expect(newlyUnlocked(toDefs(list), stats, [])).toEqual(["w2", "perfect"]);
  });
  it("keeps the unlock date, progress and locked state", () => {
    const views = achievementViews(list, [{ id: "1", achievement_id: "w2", course_id: null, unlocked_at: "2026-06-10T10:00:00Z" }], stats);
    expect(views.find((v) => v.id === "w2")).toMatchObject({ unlocked: true, unlockedAt: "2026-06-10T10:00:00Z" });
    expect(views.find((v) => v.id === "de3")).toMatchObject({ unlocked: false, value: 2, target: 3 });
    expect(views.find((v) => v.id === "odd")).toMatchObject({ unlocked: false, value: 0 });
  });
});

describe("content/achievements.yaml", () => {
  const list = AchievementsFileSchema.parse(parse(fs.readFileSync(path.join(process.cwd(), "content", "achievements.yaml"), "utf8")));
  it("has ~20 unique achievements with known conditions and all four languages", () => {
    expect(list.length).toBeGreaterThanOrEqual(20);
    expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
    expect(toDefs(list)).toHaveLength(list.length);
    for (const a of list) {
      for (const field of [a.title, a.description, a.hint]) expect(Object.keys(field ?? {}).sort()).toEqual(["de", "en", "fr", "nl"]);
    }
  });
});
