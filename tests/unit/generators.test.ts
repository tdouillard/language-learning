// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createContext, generateItems, meetsRequirements } from "../../src/content/generators";
import { corrupt } from "../../src/content/generators/grammar";
import type { LanguageBundle } from "../../src/content/types";
import { GAMES, getGameMeta } from "../../src/games/registry";
import { seededRng } from "../../src/learning/rng";
import { loadContent } from "../../tools/content/load";

const content = loadContent(path.resolve(__dirname, "../../content"));
const concepts = content.concepts.map((c) => c.value);
/* Learning order: the German curriculum's lessons first (like a real session), then any concept it does not list. */
const lessonIds = (content.languages.de.curriculum?.units ?? []).flatMap((u) => u.lessons.flatMap((l) => l.concepts ?? []));
const conceptIds = [...new Set([...lessonIds, ...concepts.map((c) => c.id)])];

function bundle(code: string): LanguageBundle {
  const l = content.languages[code];
  return {
    language: l.language!,
    lexicon: l.lexicon.map((x) => x.value),
    grammar: l.grammar.map((x) => x.value),
    dialogues: l.dialogues.map((x) => x.value), curriculum: l.curriculum ?? { units: [] },
  };
}

const ctx = (target: string, source: string, seed = 7) =>
  createContext(bundle(target), bundle(source), concepts, seededRng(seed));
const game = (id: string) => getGameMeta(id)!;
const gen = (id: string, target: string, source: string, seed = 7) =>
  generateItems(game(id), ctx(target, source, seed), conceptIds, 20);

describe("categorize bins come from declared feature values", () => {
  it("German gender gives 3 article bins", () => {
    const items = gen("spice-rack", "de", "en");
    expect(items.length).toBeGreaterThanOrEqual(10);
    const first = items[0];
    expect(first.shape === "categorize" && first.bins).toEqual(["der", "die", "das"]);
    expect(items.map((i) => (i.shape === "categorize" ? `${i.label}:${i.bins[i.bin]}` : ""))).toContain("Apfel:der");
  });
  it("Dutch gender gives 2 article bins", () => {
    const items = gen("spice-rack", "nl", "en");
    expect(items[0].shape === "categorize" && items[0].bins).toEqual(["de", "het"]);
    expect(items.map((i) => (i.shape === "categorize" ? `${i.label}:${i.bins[i.bin]}` : ""))).toContain("brood:het");
  });
  it("English has no article-gender, so spice-rack/ink-studio yield nothing but chop-chop works by tag", () => {
    expect(meetsRequirements(game("spice-rack"), bundle("en").language)).toBe(false);
    expect(gen("spice-rack", "en", "de")).toEqual([]);
    expect(gen("ink-studio", "en", "de")).toEqual([]);
    expect(gen("chop-chop", "en", "de").length).toBeGreaterThanOrEqual(game("chop-chop").minItems);
  });
});

describe("snapshots per language (seed 7)", () => {
  const snap = (target: string, source: string, id: string) =>
    gen(id, target, source).slice(0, 2);
  for (const [target, source] of [["de", "en"], ["nl", "en"], ["en", "de"]] as const) {
    for (const id of ["order-up", "pixel-blaster", "villain-memory", "boss-typer", "speech-bubble", "word-kitchen"]) {
      it(`${target}/${id}`, () => expect(snap(target, source, id)).toMatchSnapshot());
    }
  }
  it("de article choice and error-spot", () => {
    expect(gen("article-runner", "de", "en").slice(0, 2)).toMatchSnapshot();
    expect(gen("suspect-lineup", "de", "en").slice(0, 2)).toMatchSnapshot();
  });
});

describe("invariants", () => {
  it("is deterministic for a seed and varies across seeds", () => {
    expect(gen("order-up", "de", "en", 1)).toEqual(gen("order-up", "de", "en", 1));
    expect(gen("order-up", "de", "en", 1)).not.toEqual(gen("order-up", "de", "en", 2));
  });
  it("every item is well-formed and the answer is in range", () => {
    for (const [t, s] of [["de", "en"], ["nl", "en"], ["en", "de"]] as const)
      for (const g of GAMES) {
        for (const i of generateItems(g, ctx(t, s), conceptIds, 20)) {
          expect(i.shape).toBe(g.itemShape);
          if (i.shape === "choice" || i.shape === "cloze" || i.shape === "listen-choose") {
            expect(i.answer).toBeGreaterThanOrEqual(0);
            expect(i.answer).toBeLessThan(i.options.length);
          }
          if (i.shape === "categorize") expect(i.bin).toBeLessThan(i.bins.length);
          if (i.shape === "error-spot") expect(new Set(i.sentences).size).toBe(i.sentences.length);
          if (i.shape === "form-build") expect(i.parts.join("")).toBe(i.target);
        }
      }
  });
  it("never produces fewer items than the game minimum and respects the maximum", () => {
    for (const g of GAMES) {
      const n = gen(g.id, "de", "en").length;
      expect(n === 0 || (n >= g.minItems && n <= g.maxItems)).toBe(true);
    }
  });
  it("restricts to the given concepts (planned items first)", () => {
    const only = ["food.apple", "food.bread", "food.milk", "food.egg", "food.fish", "food.cake"];
    const items = generateItems(game("villain-memory"), ctx("de", "en"), only, 6);
    expect(items.map((i) => i.id.split("#")[0])).toEqual(only);
  });
  it("corrupt() changes the sentence", () => {
    const de = bundle("de").language;
    expect(corrupt("Das Brot ist warm.", de, () => 0)).not.toBe("Das Brot ist warm.");
    expect(corrupt("Hi", de, () => 0)).toBeNull();
  });
});

describe("games with restored minimums still generate from the A1 content", () => {
  for (const [target, source] of [["de", "en"], ["nl", "en"], ["en", "de"]] as const) {
    for (const id of ["wire-defuse", "word-kitchen", "speech-bubble"]) {
      if (id === "wire-defuse" && target !== "de") continue; // needs the `case` feature, which only German declares
      it(`${target}/${id} yields at least minItems`, () => {
        const meta = game(id);
        const a1 = concepts.filter((c) => c.cefr === "A1").map((c) => c.id);
        expect(generateItems(meta, ctx(target, source), a1, meta.minItems).length).toBeGreaterThanOrEqual(meta.minItems);
      });
    }
  }
});
