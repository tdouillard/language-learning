// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cardIdOf } from "../../src/content/generators";
import type { LanguageBundle } from "../../src/content/types";
import { GAMES } from "../../src/games/registry";
import { learningConfig } from "../../src/learning/config";
import type { GamePrefs } from "../../src/learning/recommender";
import type { CardState } from "../../src/learning/types";
import { freePlayGames, lessonsOf, planFreePlay, planSession } from "../../src/session/plan";
import type { PlanInput } from "../../src/session/plan";
import cfg from "../../src/session/session.config.json";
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
  target: bundle("nl"), source: bundle("en"), concepts, states: {}, prefs: { game }, now, seed: 7, isPlayable: () => true, ...over,
});
const mastered = (ids: string[]): Record<string, CardState> =>
  Object.fromEntries(ids.map((id) => [id, {
    due: now.toISOString(), stability: 99, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 3, lapses: 0, state: 2, last_review: now.toISOString(),
  }]));

/** Concepts that appear only in lessons after the first one, the fresh learner's active lesson. */
function laterOnly(target: LanguageBundle): Set<string> {
  const lessons = lessonsOf(target, concepts);
  const first = new Set(lessons[0].conceptIds);
  return new Set(lessons.slice(1).flatMap((l) => l.conceptIds).filter((id) => !first.has(id)));
}

describe("tiers for a fresh learner on the nl course", () => {
  it("plans only recognise-tier games, and at least minGames of them", () => {
    const plan = planSession(input());
    expect(plan.games.length).toBeGreaterThanOrEqual(cfg.minGames);
    for (const g of plan.games) expect(g.meta.tier).toBe("recognise");
  });

  it("does not tier-gate free play (the learner's explicit choice)", () => {
    const grid = freePlayGames(input());
    expect(grid.some((g) => g.tier !== "recognise")).toBe(true);
  });

  it("never generates an item that references a concept from a later lesson", () => {
    const later = laterOnly(bundle("nl"));
    const plan = planSession(input());
    for (const g of plan.games) for (const item of g.items) expect(later.has(cardIdOf(item.id))).toBe(false);
    for (const id of plan.plannedIds) expect(later.has(id)).toBe(false);
    for (const meta of GAMES) {
      const free = planFreePlay(input(), meta.id);
      if (!free) continue;
      for (const item of free.games[0].items) expect(later.has(cardIdOf(item.id))).toBe(false);
    }
  });

  it("unlocks the recall tier once the active lesson reaches its threshold", () => {
    const ids = lessonsOf(bundle("nl"), concepts)[0].conceptIds;
    const needed = Math.ceil(ids.length * learningConfig.tiers.recall);
    const tiers = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      for (const g of planSession(input({ seed, states: mastered(ids.slice(0, needed)) })).games) tiers.add(g.meta.tier);
    }
    expect(tiers.has("recall")).toBe(true);
    expect(tiers.has("judge")).toBe(false);
  });
});
