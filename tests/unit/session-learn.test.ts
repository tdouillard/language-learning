// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { LanguageBundle } from "../../src/content/types";
import { initialRunnerState, runnerReducer, withoutSeenLearn } from "../../src/session/machine";
import { planFreePlay, planSession } from "../../src/session/plan";
import type { PlanInput } from "../../src/session/plan";
import { loadContent } from "../../tools/content/load";

const content = loadContent(path.resolve(__dirname, "../../content"));
const concepts = content.concepts.map((c) => c.value);
const bundle = (code: string): LanguageBundle => {
  const l = content.languages[code];
  return { language: l.language!, lexicon: l.lexicon.map((x) => x.value), grammar: l.grammar.map((x) => x.value), curriculum: l.curriculum! };
};
const now = new Date("2026-01-10T10:00:00Z");
const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  target: bundle("de"), source: bundle("en"), concepts, states: {}, prefs: { game: { mode: "recommended", preferredMechanics: [], preferredSkills: [], disabledThemes: [], disabledGames: [] } },
  now, seed: 11, isPlayable: () => true, ...over,
});

describe("Learn phase in the session machine", () => {
  it("a planned session with learn cards starts at learn, and learnDone moves to the first game's intro", () => {
    const plan = planSession(input());
    expect(plan.learn?.length).toBeGreaterThan(0);
    let s = runnerReducer(initialRunnerState, { type: "planned", plan, now });
    expect(s.phase).toBe("learn");
    s = runnerReducer(s, { type: "learnDone" });
    expect(s.phase).toBe("intro");
    expect(s.index).toBe(0);
  });

  it("a planned session without learn cards goes straight to intro, and learnDone is ignored there", () => {
    const plan = { ...planSession(input()), learn: [] };
    const s = runnerReducer(initialRunnerState, { type: "planned", plan, now });
    expect(s.phase).toBe("intro");
    expect(runnerReducer(s, { type: "learnDone" })).toBe(s);
  });

  it("learnDone is ignored outside the learn phase", () => {
    expect(runnerReducer(initialRunnerState, { type: "learnDone" })).toBe(initialRunnerState);
  });
});

describe("Learn cards in plans", () => {
  it("recommended sessions carry the active lesson's word and rule cards", () => {
    const kinds = new Set(planSession(input()).learn?.map((c) => c.kind));
    expect(kinds.has("word")).toBe(true);
    expect(kinds.has("rule")).toBe(true);
  });

  it("free play carries no Learn step", () => {
    expect(planFreePlay(input(), "villain-memory")?.learn).toBeUndefined();
  });

  it("withoutSeenLearn empties the cards of a lesson the learner has seen, and keeps the rest", () => {
    const plan = planSession(input());
    expect(withoutSeenLearn(plan, () => true).learn).toEqual([]);
    expect(withoutSeenLearn(plan, () => false)).toBe(plan);
    expect(withoutSeenLearn(plan, undefined)).toBe(plan);
  });
});
