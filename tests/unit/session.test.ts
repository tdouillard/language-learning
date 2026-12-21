// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GAMES, implementedGameIds } from "../../src/games/registry";
import type { GameResult } from "../../src/games/types";
import type { GamePrefs } from "../../src/learning/recommender";
import type { LanguageBundle } from "../../src/content/types";
import { finalizeSession, initialRunnerState, runnerReducer } from "../../src/session/machine";
import { noLearn } from "../../src/session/types";
import { createMemoryStore } from "../../src/session/memoryStore";
import { freePlayGames, lessonPath, lessonsOf, planFreePlay, planSession, wordIdsOf } from "../../src/session/plan";
import type { PlanInput } from "../../src/session/plan";
import { collapseByCard } from "../../src/session/results";
import { loadContent } from "../../tools/content/load";

const content = loadContent(path.resolve(__dirname, "../../content"));
const concepts = content.concepts.map((c) => c.value);
const bundle = (code: string): LanguageBundle => {
  const l = content.languages[code];
  return { language: l.language!, lexicon: l.lexicon.map((x) => x.value), grammar: l.grammar.map((x) => x.value), dialogues: l.dialogues.map((x) => x.value), curriculum: l.curriculum! };
};
const game: GamePrefs = { mode: "recommended", preferredMechanics: [], preferredSkills: [], disabledThemes: [], disabledGames: [] };
const now = new Date("2026-01-10T10:00:00Z");
const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  target: bundle("de"), source: bundle("en"), concepts, states: {}, prefs: { game }, now, seed: 11, isPlayable: () => true, ...over,
});
const result = (gameId: string, ids: string[], correct = true): GameResult => ({
  gameId, score: 100, durationMs: 60000, itemResults: ids.map((itemId) => ({ itemId, correct, ms: 1500 })),
});

describe("planSession", () => {
  it("builds 3-5 distinct games, each with enough items, from the new words", () => {
    const plan = planSession(input());
    expect(plan.games.length).toBeGreaterThanOrEqual(3);
    expect(plan.games.length).toBeLessThanOrEqual(5);
    expect(new Set(plan.games.map((g) => g.meta.id)).size).toBe(plan.games.length);
    for (const g of plan.games) expect(g.items.length).toBeGreaterThanOrEqual(g.meta.minItems);
    expect(plan.lessonId).toBe("de.u1.l1");
    expect(plan.newIds.length).toBe(plan.plannedIds.length);
  });
  it("is deterministic per seed", () => {
    const ids = (s: number) => planSession(input({ seed: s })).games.map((g) => g.meta.id);
    expect(ids(5)).toEqual(ids(5));
  });
  it("respects disabled themes/games and admin flags", () => {
    const plan = planSession(input({ prefs: { game: { ...game, disabledThemes: ["kitchen"] }, admin: { disabledGames: ["speech-bubble"], disabledThemes: ["thriller"] } } }));
    for (const g of plan.games) {
      expect(g.meta.theme).not.toBe("kitchen");
      expect(g.meta.theme).not.toBe("thriller");
      expect(g.meta.id).not.toBe("speech-bubble");
    }
  });
  it("English target skips gender games", () => {
    const plan = planSession(input({ target: bundle("en"), source: bundle("de") }));
    expect(plan.games.map((g) => g.meta.id)).not.toContain("spice-rack");
  });
  it("by default only implemented games are planned", () => {
    const plan = planSession(input({ isPlayable: undefined }));
    const planned = plan.games.map((g) => g.meta.id);
    expect(planned.length).toBeGreaterThan(0);
    for (const id of planned) expect(implementedGameIds()).toContain(id);
  });
  it("returns no games when everything is disabled", () => {
    expect(planSession(input({ prefs: { game: { ...game, disabledGames: GAMES.map((g) => g.id) } } })).games).toEqual([]);
  });
});

describe("free play and lesson path", () => {
  it("plans a single game, and the grid hides disabled themes", () => {
    expect(planFreePlay(input(), "villain-memory")?.games).toHaveLength(1);
    expect(planFreePlay(input({ target: bundle("en"), source: bundle("de") }), "spice-rack")).toBeNull();
    const grid = freePlayGames(input({ prefs: { game: { ...game, disabledThemes: ["comics"] } } }));
    expect(grid.some((g) => g.theme === "comics")).toBe(false);
    expect(grid.length).toBeGreaterThan(5);
  });
  it("marks the first lesson current, and done once mastered", () => {
    const lessons = lessonsOf(bundle("de"), concepts);
    expect(lessonPath(lessons, {})[0]).toMatchObject({ status: "current", mastery: 0 });
    const strong = Object.fromEntries(lessons[0].conceptIds.map((id) => [id, { ...planCard(), stability: 99 }]));
    expect(lessonPath(lessons, strong)[0].status).toBe("done");
  });
});

const words = wordIdsOf(bundle("de"));

function planCard() {
  const r = finalizeSession({}, planSession(input()), [result("order-up", ["food.apple#listen"])], now, now, noLearn, words);
  return r.updatedStates["food.apple"];
}

describe("results and finalize", () => {
  it("collapses duplicate cards across games and updates FSRS state", () => {
    const rs = [result("a", ["food.apple#listen", "food.milk#pair"]), result("b", ["food.apple#bin-gender"], false)];
    expect(collapseByCard(rs).find((o) => o.cardId === "food.apple")?.correct).toBe(false);
    const rec = finalizeSession({}, planSession(input()), rs, now, new Date(now.getTime() + 90000), noLearn, words);
    expect(Object.keys(rec.updatedStates).sort()).toEqual(["food.apple", "food.milk"]);
    expect(rec.updatedStates["food.milk"].reps).toBe(1);
    expect(rec.summary).toMatchObject({ newWords: 1, correct: 2, total: 3, durationMs: 90000 });
    expect(rec.summary.accuracy).toBeCloseTo(2 / 3);
    expect(rec.summary.xp).toBeGreaterThan(0);
  });
  it("does not count already-known cards as new words", () => {
    const first = finalizeSession({}, planSession(input()), [result("a", ["food.milk#x"])], now, now, noLearn, words);
    const again = finalizeSession(first.updatedStates, planSession(input()), [result("a", ["food.milk#x"])], now, now, noLearn, words);
    expect(again.summary.newWords).toBe(0);
  });
});

describe("runner machine + store", () => {
  it("runs a whole session and persists once", async () => {
    const store = createMemoryStore();
    const course = { target: "de", source: "en" };
    const plan = { ...planSession(input()), learn: [] }; // no Learn step: this test covers the games
    let s = runnerReducer(initialRunnerState, { type: "planned", plan, now });
    expect(s.phase).toBe("intro");
    const rs: GameResult[] = [];
    for (let i = 0; i < plan.games.length; i++) {
      s = runnerReducer(s, { type: "play" });
      const r = result(plan.games[i].meta.id, plan.games[i].items.map((x) => x.id));
      rs.push(r);
      s = runnerReducer(s, { type: "gameDone", result: r });
      expect(s.phase).toBe("result");
      s = runnerReducer(s, { type: "next" });
    }
    expect(s.phase).toBe("result"); // last game: the hook finalizes instead of advancing
    const rec = finalizeSession({}, plan, s.results, now, new Date(now.getTime() + 1000), noLearn, words);
    await store.saveSession(course, rec);
    expect(store.records).toHaveLength(1);
    const states = await store.loadStates(course);
    expect(Object.keys(states).length).toBe(Object.keys(rec.updatedStates).length);
    expect(await store.loadRecentGames(course)).toEqual(plan.games.map((g) => g.meta.id));
  });
  it("shows an empty state when nothing can be played", () => {
    const s = runnerReducer(initialRunnerState, { type: "planned", plan: { lessonId: null, plannedIds: [], newIds: [], games: [], mode: "recommended" }, now });
    expect(s.phase).toBe("empty");
  });
});
