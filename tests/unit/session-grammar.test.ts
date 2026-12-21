// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cardIdOf } from "../../src/content/generators";
import type { Lesson, LanguageBundle } from "../../src/content/types";
import { getGameMeta } from "../../src/games/registry";
import type { GameItem } from "../../src/games/types";
import type { GamePrefs } from "../../src/learning/recommender";
import { planFreePlay, planSession } from "../../src/session/plan";
import type { PlanInput } from "../../src/session/plan";
import { loadContent } from "../../tools/content/load";

const content = loadContent(path.resolve(__dirname, "../../content"));
const concepts = content.concepts.map((c) => c.value);
const bundle = (code: string): LanguageBundle => {
  const l = content.languages[code];
  return {
    language: l.language!,
    lexicon: l.lexicon.map((x) => x.value),
    grammar: l.grammar.map((x) => x.value),
    dialogues: l.dialogues.map((x) => x.value),
    curriculum: l.curriculum!,
  };
};
const nl = bundle("nl");
const en = bundle("en");
/**
 * A course with one synthetic lesson (its own words and grammar), so the curriculum's own lesson plan, which other
 * content work changes, does not affect these checks. The lesson is the active one from the first state.
 */
const lesson = (grammar: string[]): Lesson => ({
  id: "test.grammar",
  concepts: ["verb.travel", "verb.visit", "verb.meet", "verb.forget", "verb.pay", "verb.send", "verb.bring", "verb.try", "verb.use", "verb.change", "verb.carry"],
  grammar,
  unlock: { after: null },
});
const onlyLesson = (grammar: string[]): LanguageBundle => ({
  ...nl,
  curriculum: { units: [{ id: "test", cefr: "A2", title: { en: "Test" }, lessons: [lesson(grammar)] }] },
});
const PAST = ["nl.past.simple", "nl.possessive"];
const game: GamePrefs = { mode: "recommended", preferredMechanics: [], preferredSkills: [], disabledThemes: [], disabledGames: [] };
const now = new Date("2026-01-10T10:00:00Z");
/**
 * The cloze game, opened to the first tier: the grammar cloze items (past, pronouns, possessives) land in it.
 * (Tier gating is not under test here; a new learner's recall tier needs mastery.)
 */
const speech = { ...getGameMeta("speech-bubble")!, tier: "recognise" as const };
const input = (target: LanguageBundle, over: Partial<PlanInput> = {}): PlanInput => ({
  target, source: en, concepts, states: {}, prefs: { game }, now, seed: 5, isPlayable: () => true, games: [speech], ...over,
});
const grammarItems = (items: readonly GameItem[], id: string) => items.filter((i) => cardIdOf(i.id) === id);

describe("sessions for a lesson with grammar points", () => {
  it("a session for a lesson with nl.past.simple includes past-tense items", () => {
    const plan = planSession(input(onlyLesson(PAST)));
    const past = grammarItems(plan.games.flatMap((g) => g.items), "nl.past.simple");
    expect(plan.games.map((g) => g.meta.id)).toEqual(["speech-bubble"]);
    expect(past.length).toBeGreaterThan(0);
    for (const i of past) {
      expect(i.shape).toBe("cloze");
      if (i.shape !== "cloze") continue;
      expect(i.before).toBe("Gisteren ");
      expect([" ik thuis.", " wij thuis."]).toContain(i.after);
    }
  });

  it("free play on that lesson is fed by the same grammar items", () => {
    const plan = planFreePlay(input(onlyLesson(PAST)), "speech-bubble");
    expect(plan).not.toBeNull();
    expect(grammarItems(plan!.games.flatMap((g) => g.items), "nl.past.simple").length).toBeGreaterThan(0);
  });

  it("every grammar item carries its grammar point's id, so its results reach that FSRS card", () => {
    const items = planFreePlay(input(onlyLesson(PAST)), "speech-bubble")!.games.flatMap((g) => g.items);
    const grammarIds = new Set(["nl.past.simple", "nl.pronoun.object", "nl.possessive"]);
    const fromGrammar = items.filter((i) => grammarIds.has(cardIdOf(i.id)));
    expect(fromGrammar.length).toBeGreaterThan(0);
    for (const i of fromGrammar) expect(i.id).toMatch(/^nl\.[a-z.]+#/);
  });
});
