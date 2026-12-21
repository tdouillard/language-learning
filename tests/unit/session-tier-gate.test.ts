// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { GamePrefs } from "../../src/learning/recommender";
import type { CardState } from "../../src/learning/types";
import type { Concept, Dialogue, GrammarPoint, Lesson, LanguageBundle, Lexeme } from "../../src/content/types";
import { gateIdsOf, planSession } from "../../src/session/plan";
import type { PlanInput } from "../../src/session/plan";

/* A synthetic course: a word lesson, a grammar lesson, then a dialogue lesson. Only the gate is under test. */

/* Eight words in the first lesson: enough known words for the recognise games' minimum item counts. */
const WORDS = ["food.apple", "food.milk", "food.coffee", "food.sugar", "food.bread", "food.cheese", "food.butter", "food.egg"];
const TEA = "food.tea";

const concepts: Concept[] = [...WORDS, TEA].map((id) => ({ id, pos: "noun", tags: ["food"], cefr: "A1" }));
const lex = (concept: string, lemma: string): Lexeme => ({ concept, lemma, features: {}, forms: {}, examples: [] });

const DLG: Dialogue = {
  id: "nl.u3.d1",
  cefr: "A1",
  title: { en: "Ordering a coffee" },
  cast: ["waiter", "you"],
  concepts: ["food.coffee", "food.milk", "food.sugar"],
  lines: [
    { who: "waiter", text: "Goedemiddag, wat wilt u drinken?", translation: { en: "Good afternoon, what would you like?" } },
    { who: "you", text: "Een koffie met melk, alstublieft.", translation: { en: "A coffee with milk, please." } },
    { who: "waiter", text: "Met suiker of zonder?", translation: { en: "With sugar or without?" } },
    { who: "you", text: "Met suiker, graag.", translation: { en: "With sugar, please." } },
  ],
  questions: [{ prompt: { en: "What does the customer order?" }, options: ["koffie", "thee", "bier"], answer: 0 }],
};

const PAST: GrammarPoint = {
  id: "nl.past.simple", cefr: "A2", skill: "grammar", explain: { en: "Past tense" },
  generators: [{ shape: "sequence", sentences: ["Gisteren dronk ik koffie met melk.", "Ik dronk thee met suiker."] }],
};
/* Declares only a shape the grammar games never read, so it cannot gate anything. */
const GENDER: GrammarPoint = { id: "nl.gender.basic", cefr: "A1", skill: "gender", explain: { en: "Gender" }, generators: [{ shape: "choice" }] };

const LESSONS: Lesson[] = [
  { id: "nl.u1.words", concepts: WORDS, grammar: [], unlock: { after: null } },
  { id: "nl.u2.past", concepts: ["food.apple", TEA], grammar: ["nl.past.simple"], unlock: { after: "nl.u1.words" } },
  { id: "nl.u3.d1", dialogue: "nl.u3.d1", grammar: [], unlock: { after: "nl.u2.past" } },
];

const target: LanguageBundle = {
  language: { code: "nl", name: { en: "Dutch" }, script: "latin", tts: {}, features: {}, articles: {} },
  lexicon: concepts.map((c) => lex(c.id, c.id.slice("food.".length))),
  grammar: [PAST, GENDER],
  dialogues: [DLG],
  curriculum: { units: [{ id: "nl.u1", cefr: "A1", title: { en: "Unit 1" }, lessons: LESSONS }] },
};

const game: GamePrefs = { mode: "recommended", preferredMechanics: [], preferredSkills: [], disabledThemes: [], disabledGames: [] };
const now = new Date("2026-01-10T10:00:00Z");
const input = (states: Record<string, CardState>, over: Partial<PlanInput> = {}): PlanInput => ({
  target, source: target, concepts, states, prefs: { game }, now, seed: 7, isPlayable: () => true, ...over,
});
const mastered = (ids: readonly string[]): Record<string, CardState> =>
  Object.fromEntries(ids.map((id) => [id, {
    due: now.toISOString(), stability: 99, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 3, lapses: 0, state: 2, last_review: now.toISOString(),
  }]));

/** Every tier the planner allowed over a range of seeds. */
function tiersAcross(states: Record<string, CardState>): Set<string> {
  const tiers = new Set<string>();
  for (let seed = 1; seed <= 20; seed++) for (const g of planSession(input(states, { seed })).games) tiers.add(g.meta.tier);
  return tiers;
}

describe("gateIdsOf", () => {
  it("gates a dialogue lesson by its dialogue card", () => {
    expect(gateIdsOf(LESSONS[2], ["food.coffee", "food.milk", "food.sugar"], target)).toEqual(["nl.u3.d1"]);
  });

  it("gates a grammar lesson by its grammar cards that its games can feed", () => {
    expect(gateIdsOf(LESSONS[1], ["food.apple", TEA], target)).toEqual(["nl.past.simple"]);
  });

  it("gates a word lesson, or a grammar lesson with nothing feedable, by its concepts", () => {
    expect(gateIdsOf(LESSONS[0], WORDS, target)).toEqual(WORDS);
    const gendered: Lesson = { ...LESSONS[1], grammar: ["nl.gender.basic"] };
    expect(gateIdsOf(gendered, ["food.apple", TEA], target)).toEqual(["food.apple", TEA]);
  });
});

describe("tier gate of a fresh dialogue lesson", () => {
  // Every concept of the dialogue was mastered in earlier lessons; only the dialogue itself is new.
  const states = mastered([...WORDS, TEA]);

  it("is the active lesson, and plans games only in the recognise tier", () => {
    const plan = planSession(input(states));
    expect(plan.lessonId).toBe("nl.u3.d1");
    expect(plan.games.length).toBeGreaterThan(0);
    for (const g of plan.games) expect(g.meta.tier).toBe("recognise");
  });

  it("opens the recall tier once the dialogue's own card is mastered", () => {
    const tiers = tiersAcross({ ...states, ...mastered(["nl.u3.d1"]) });
    expect(tiers.has("recall")).toBe(true);
  });
});

describe("tier gate of a fresh grammar lesson", () => {
  // Apple (shared with the grammar lesson) is mastered, tea is not: the concept share alone would open recall.
  const states = mastered(WORDS);

  it("is the active lesson, and plans only recognise-tier games", () => {
    const plan = planSession(input(states));
    expect(plan.lessonId).toBe("nl.u2.past");
    expect(plan.games.length).toBeGreaterThan(0);
    for (const g of plan.games) expect(g.meta.tier).toBe("recognise");
  });

  it("opens the recall tier once the grammar card is mastered", () => {
    const tiers = tiersAcross({ ...states, ...mastered(["nl.past.simple"]) });
    expect(tiers.has("recall")).toBe(true);
  });
});
