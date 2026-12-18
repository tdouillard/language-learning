import { describe, expect, it } from "vitest";
import { caseChoice } from "../../src/content/generators/case";
import type { GenContext } from "../../src/content/generators/context";

const DEFINITE = {
  m: { nom: "der", acc: "den", dat: "dem", gen: "des" },
  f: { nom: "die", acc: "die", dat: "der", gen: "der" },
};
const lexeme = (concept: string, lemma: string, gender: string) => ({ concept, lemma, features: { gender }, examples: [] });
const ctx = {
  target: {
    language: {
      code: "de",
      features: {
        gender: { values: ["m", "f"], appliesTo: ["noun"], display: "article" },
        case: { values: ["nom", "acc", "dat", "gen"], appliesTo: ["noun", "article", "adjective"] },
      },
      articles: { definite: DEFINITE },
    },
    lexicon: [lexeme("apple", "Apfel", "m"), lexeme("woman", "Frau", "f")],
  },
  source: null,
  concepts: new Map(),
  rng: (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(),
  audioBase: "",
} as unknown as GenContext;

describe("case drills (caseChoice)", () => {
  it("asks each masculine noun in one case, with the four distinct articles as options", () => {
    const items = caseChoice(ctx, ["apple"], 5, "case");
    expect(items).toHaveLength(1);
    const it0 = items[0];
    expect(it0.shape).toBe("choice");
    expect(it0.options).toEqual(["der", "den", "dem", "des"]);
    const asked = it0.prompt.match(/\((nom|acc|dat|gen)\)$/)?.[1];
    expect(asked).toBeDefined();
    expect(it0.options[it0.answer]).toBe(DEFINITE.m[asked as keyof typeof DEFINITE.m]);
  });

  it("skips feminine nouns where no case has a unique article", () => {
    expect(caseChoice(ctx, ["woman"], 5, "case")).toEqual([]);
  });

  it("returns nothing when the feature is missing or the noun has no article table", () => {
    expect(caseChoice(ctx, ["apple"], 5, "nope")).toEqual([]);
    const odd = { ...ctx, target: { ...ctx.target, lexicon: [lexeme("x", "X", "zz")] } } as unknown as GenContext;
    expect(caseChoice(odd, ["x"], 5, "case")).toEqual([]);
  });
});
