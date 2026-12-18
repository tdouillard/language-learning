import { describe, expect, it } from "vitest";
import { definiteArticle } from "../../src/app/articles";
import { findCourse, toCardState, toFinishedSession } from "../../src/app/sessionStore";
import { computeWeakness } from "../../src/app/weakness";
import { navItemsFor } from "../../src/components/navItems";
import { DICTIONARIES, UI_LANGS } from "../../src/i18n";
import { newCardState } from "../../src/learning/fsrs";
import type { Language, Lexeme } from "../../src/content/types";
import type { GameResultRow, TestResultRow } from "../../src/services/schemas";
import type { SessionRecord } from "../../src/session/types";

const ids = (role: string, off: string[] = []) => navItemsFor(role, (f) => !off.includes(f)).map((i) => i.id);

describe("nav by feature flags", () => {
  it("hides items whose feature is off (dashboard -> Community)", () => {
    expect(ids("member", ["translator", "test", "dashboard"])).toEqual(["play", "progress", "settings"]);
  });
  it("keeps Admin for admins even with every feature off", () => {
    expect(ids("admin", ["translator", "test", "dashboard", "achievements"]).at(-1)).toBe("admin");
  });
});

describe("weakness", () => {
  const test = { id: "t", course_id: "c", taken_at: "2026-01-01", scores: { vocab: 80, gender: 20 }, cefr: "A1", focus: [] } as TestResultRow;
  const game = (accuracy: number) => ({ game_id: "g", accuracy } as GameResultRow);
  it("turns test scores into 0..1 weakness", () => {
    const w = computeWeakness([test], [], () => undefined);
    expect(w.vocab).toBeCloseTo(0.2);
    expect(w.gender).toBeCloseTo(0.8);
  });
  it("uses recent accuracy when there is no test, and blends both when there are", () => {
    expect(computeWeakness([], [game(0.5), game(1)], () => ["vocab"]).vocab).toBeCloseTo(0.25);
    expect(computeWeakness([test], [game(1)], () => ["vocab"]).vocab).toBeCloseTo(0.6 * 0.2);
  });
});

describe("session store mapping", () => {
  const courses = [{ id: "c1", user_id: "u", target_lang: "de", source_lang: "en", current_lesson: null, started_at: "", active: true }];
  it("finds a course by target + source", () => {
    expect(findCourse(courses, { target: "de", source: "en" })?.id).toBe("c1");
    expect(findCourse(courses, { target: "en", source: "de" })).toBeUndefined();
  });
  it("maps Play's record to a finished session with item states", () => {
    const card = newCardState();
    const rec: SessionRecord = {
      startedAt: "2026-01-01T10:00:00.000Z", endedAt: "2026-01-01T10:05:00.000Z", mode: "free", lessonId: null,
      summary: { xp: 10.4, newWords: 0, newWordIds: [], accuracy: 1, correct: 1, total: 1, games: [{ gameId: "g", score: 5, accuracy: 0.9 }], durationMs: 1000 },
      results: [{ gameId: "g", itemResults: [{ itemId: "a", correct: true, ms: 100 }], score: 5.2, durationMs: 999.6 }],
      updatedStates: { a: card },
    };
    const f = toFinishedSession("c1", rec);
    expect(f).toMatchObject({ courseId: "c1", mode: "manual", xp: 10 });
    expect(f.games[0]).toMatchObject({ game_id: "g", accuracy: 0.9, score: 5, duration_ms: 1000 });
    expect(f.itemStates[0]).toMatchObject({ item_id: "a", course_id: "c1" });
    expect(toCardState({ ...card, course_id: "c1", item_id: "a", learning_steps: 0 })).toEqual(card);
  });
});

describe("definiteArticle", () => {
  const lx = (gender: string) => ({ features: { gender } }) as unknown as Lexeme;
  it("reads the article from the feature flagged display:article", () => {
    const de = {
      features: { gender: { values: ["m"], appliesTo: ["noun"], display: "article" } },
      articles: { definite: { m: { nom: "der" }, n: { nom: "das" } } },
    } as unknown as Language;
    expect(definiteArticle(de)(lx("m"))).toBe("der");
    const nl = { features: { gender: { values: ["c"], appliesTo: ["noun"], display: "article" } }, articles: { definite: { neuter: "het" } } } as unknown as Language;
    expect(definiteArticle(nl)(lx("neuter"))).toBe("het");
  });
  it("gives nothing without an article feature", () => {
    expect(definiteArticle({ features: {}, articles: {} } as unknown as Language)(lx("m"))).toBeUndefined();
  });
});

describe("app strings", () => {
  it("has every app.* key in every language", () => {
    const keys = Object.keys(DICTIONARIES.en).filter((k) => k.startsWith("app.") && k !== "app.name");
    expect(keys.length).toBeGreaterThan(10);
    for (const lang of UI_LANGS) for (const k of keys) expect(DICTIONARIES[lang][k], `${lang}:${k}`).toBeTruthy();
  });
});
