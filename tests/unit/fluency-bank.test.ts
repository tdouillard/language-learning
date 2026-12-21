// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createContext } from "../../src/content/generators";
import { buildFluencyBank, pickQuestion } from "../../src/content/generators/fluency-bank";
import type { LanguageBundle } from "../../src/content/types";
import { learningConfig } from "../../src/learning/config";
import { seededRng } from "../../src/learning/rng";
import { loadContent } from "../../tools/content/load";

const content = loadContent(path.resolve(__dirname, "../../content"));
const concepts = content.concepts.map((c) => c.value);

function bundle(code: string): LanguageBundle {
  const l = content.languages[code];
  return {
    language: l.language!,
    lexicon: l.lexicon.map((x) => x.value),
    grammar: l.grammar.map((x) => x.value),
    dialogues: l.dialogues.map((x) => x.value), curriculum: l.curriculum ?? { units: [] },
  };
}
const bank = (target: string, source: string, seed = 3) =>
  buildFluencyBank(createContext(bundle(target), bundle(source), concepts, seededRng(seed)));

describe("fluency bank", () => {
  it.each([["de", "en"], ["nl", "en"], ["en", "de"]])("%s: well-formed questions at valid levels", (target, source) => {
    const b = bank(target, source);
    expect(b.lang).toBe(target);
    expect(b.skills).toEqual(expect.arrayContaining(["vocab", "listening", "reading", "grammar"]));
    const ids = new Set<string>();
    for (const q of b.questions) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.level).toBeGreaterThanOrEqual(0);
      expect(q.level).toBeLessThanOrEqual(learningConfig.fluency.maxLevel);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length);
    }
  });

  it("feature questions come from declared features and carry a tag", () => {
    const de = bank("de", "en").questions.filter((q) => q.feature === "de.gender");
    expect(de.length).toBeGreaterThanOrEqual(10);
    expect(de[0].options).toEqual(["der", "die", "das"]);
    const apple = de.find((q) => q.prompt === "Apfel")!;
    expect(apple.options[apple.answer]).toBe("der");
    const nl = bank("nl", "en").questions.filter((q) => q.feature === "nl.gender");
    expect(nl[0].options).toEqual(["de", "het"]);
    expect(bank("en", "de").questions.some((q) => q.kind === "article")).toBe(false);
  });

  it("spreads questions over several levels and reports the gaps instead of failing", () => {
    for (const [t, s] of [["de", "en"], ["nl", "en"], ["en", "de"]]) {
      const b = bank(t, s);
      const levels = new Set(b.questions.map((q) => q.level));
      expect(levels.size).toBeGreaterThanOrEqual(4);
      for (const d of b.degraded) expect(b.coverage[d.skill][d.level]).toBe(0);
    }
    // A1-only starter content: the top levels have no questions in some skill.
    expect(bank("de", "en").degraded.length).toBeGreaterThan(0);
  });

  it("is deterministic for a seed and picks the nearest level when a level is empty", () => {
    expect(bank("de", "en", 5)).toEqual(bank("de", "en", 5));
    const b = bank("de", "en");
    const gap = b.degraded[0];
    const hit = pickQuestion(b, gap.skill, gap.level, new Set(), seededRng(1))!;
    expect(hit.exact).toBe(false);
    expect(hit.question.skill).toBe(gap.skill);
    const all = new Set(b.questions.filter((q) => q.skill === gap.skill).map((q) => q.id));
    expect(pickQuestion(b, gap.skill, gap.level, all, seededRng(1))).toBeNull();
  });

  it("without a source language there is no vocab, listening or reading, and grammar still works", () => {
    const b = buildFluencyBank(createContext(bundle("de"), null, concepts, seededRng(1)));
    expect(b.skills).toEqual(["grammar"]);
  });
});
