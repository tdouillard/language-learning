// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cardIdOf, createContext, generateItems, generateLessonItems } from "../../src/content/generators";
import { paradigmOf, grammarItems } from "../../src/content/generators/points";
import cfg from "../../src/content/generators/generators.config.json";
import { getGameMeta } from "../../src/games/registry";
import type { ClozeItem, GameItem, SequenceItem } from "../../src/games/types";
import type { GrammarPoint, LanguageBundle } from "../../src/content/types";
import { seededRng } from "../../src/learning/rng";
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
    curriculum: l.curriculum ?? { units: [] },
  };
};
const nl = bundle("nl");
const en = bundle("en");
const de = bundle("de");
const allNl = nl.lexicon.map((l) => l.concept);

const point = (id: string): GrammarPoint => nl.grammar.find((g) => g.id === id)!;
const ctx = (target: LanguageBundle = nl, seed = 7) => createContext(target, en, concepts, seededRng(seed));
/** Items a grammar point yields for one game shape, from a pool of concept ids. */
const itemsOf = (id: string, shape: GameItem["shape"], pool: readonly string[] = allNl, seed = 7): GameItem[] =>
  grammarItems(ctx(nl, seed), [point(id)], shape, pool, 50);
const clozeOf = (id: string, pool?: readonly string[]): ClozeItem[] => itemsOf(id, "cloze", pool) as ClozeItem[];
const sequenceOf = (id: string, pool?: readonly string[]): SequenceItem[] => itemsOf(id, "sequence", pool) as SequenceItem[];
/** The blank filled with the item's answer: the sentence the learner completes. */
const filled = (i: ClozeItem) => `${i.before}${i.options[i.answer]}${i.after}`;

const NL_POINTS = [
  "nl.past.simple", "nl.verb.separable", "nl.adj.inflection", "nl.adj.comparative",
  "nl.er", "nl.pronoun.object", "nl.possessive", "nl.time.order",
];

describe("grammar-point generators: real Dutch content", () => {
  it("each of the 8 A2 points yields at least one item of its declared shape", () => {
    for (const id of NL_POINTS) {
      const shapes = [...new Set(point(id).generators.map((g) => g.shape))];
      expect(shapes.length, id).toBeGreaterThan(0);
      for (const shape of shapes) expect(itemsOf(id, shape).length, `${id} ${shape}`).toBeGreaterThan(0);
    }
  });

  it("cloze items are well-formed: unique options, answer in range, no blanks left empty", () => {
    for (const id of NL_POINTS) {
      for (const i of clozeOf(id)) {
        expect(i.options, i.id).toHaveLength(cfg.clozeOptions);
        expect(new Set(i.options).size, i.id).toBe(i.options.length);
        expect(i.options.every((o) => typeof o === "string" && o.length > 0), i.id).toBe(true);
        expect(i.answer, i.id).toBeGreaterThanOrEqual(0);
        expect(i.answer, i.id).toBeLessThan(i.options.length);
        expect(typeof i.before === "string" && typeof i.after === "string", i.id).toBe(true);
      }
    }
  });

  it("sequence items keep their tokens in correct order and within the token limits", () => {
    for (const id of NL_POINTS) {
      for (const i of sequenceOf(id)) {
        expect(i.tokens.length, i.id).toBeGreaterThanOrEqual(cfg.minSequenceTokens);
        expect(i.tokens.length, i.id).toBeLessThanOrEqual(cfg.maxSequenceTokens);
        expect(i.tokens.every((t) => t.length > 0), i.id).toBe(true);
      }
    }
  });

  it("every item id maps to the grammar point's card, so results feed its FSRS state", () => {
    for (const id of NL_POINTS) {
      for (const shape of new Set(point(id).generators.map((g) => g.shape))) {
        for (const i of itemsOf(id, shape)) expect(cardIdOf(i.id)).toBe(id);
      }
    }
  });
});

describe("lexeme-form cloze (form + frame)", () => {
  it("past.sg fills the frame with the past form and offers the verb's other forms as wrong options", () => {
    const item = clozeOf("nl.past.simple", ["verb.work"]).find((i) => i.id === "nl.past.simple#cloze-0-verb.work");
    expect(item).toBeDefined();
    expect(item!.before).toBe("Gisteren ");
    expect(item!.after).toBe(" ik thuis.");
    expect(item!.options[item!.answer]).toBe("werkte");
    expect(filled(item!)).toBe("Gisteren werkte ik thuis.");
    const own = ["werk", "werkt", "werken", "werkten", "gewerkt"];
    for (const o of item!.options.filter((_, k) => k !== item!.answer)) expect(own).toContain(o);
  });

  it("past.pl uses the plural past form (Dutch: werkten, waren)", () => {
    const work = clozeOf("nl.past.simple", ["verb.work"]).find((i) => i.id.startsWith("nl.past.simple#cloze-1"));
    expect(work!.options[work!.answer]).toBe("werkten");
    const be = clozeOf("nl.past.simple", ["verb.be"]).find((i) => i.id.startsWith("nl.past.simple#cloze-1"));
    expect(be!.options[be!.answer]).toBe("waren");
  });

  it("the lemma form answers a bare-adjective frame ('een groot huis')", () => {
    const item = clozeOf("nl.adj.inflection", ["adj.big"]).find((i) => i.id.startsWith("nl.adj.inflection#cloze-1"));
    expect(item!.options[item!.answer]).toBe("groot");
    expect(filled(item!)).toBe("een groot huis.");
    // Wrong options are the lexeme's other forms: the inflected -e form and the comparatives.
    for (const o of item!.options.filter((_, k) => k !== item!.answer)) expect(["grote", "groter", "grootst"]).toContain(o);
  });

  it("inflected forms fill the 'de ___ hond' frame", () => {
    const item = clozeOf("nl.adj.inflection", ["adj.big"]).find((i) => i.id.startsWith("nl.adj.inflection#cloze-0"));
    expect(filled(item!)).toBe("de grote hond.");
  });

  it("irregular comparatives come from the lexicon (goed -> beter, best)", () => {
    const item = clozeOf("nl.adj.comparative", ["adj.good"]).find((i) => i.id.startsWith("nl.adj.comparative#cloze-0"));
    expect(filled(item!)).toBe("Dit huis is beter dan dat.");
    const sup = clozeOf("nl.adj.comparative", ["adj.good"]).find((i) => i.id.startsWith("nl.adj.comparative#cloze-1"));
    expect(filled(sup!)).toBe("Dit huis is het best.");
  });

  it("skips multi-word forms (no frame can place 'heb nodig')", () => {
    expect(clozeOf("nl.past.simple", ["verb.need"])).toEqual([]);
  });

  it("drops an item rather than offer fewer options than the cloze needs", () => {
    // Colours have only the inflected form: nothing but the lemma to contrast with, so no lemma-frame item.
    expect(clozeOf("nl.adj.inflection", ["colour.red"]).filter((i) => i.id.includes("cloze-1-"))).toEqual([]);
  });
});

describe("paradigm cloze (paradigm + cell + frame)", () => {
  it("object pronoun: the hint picks the object form, subject forms are the wrong options", () => {
    const item = clozeOf("nl.pronoun.object").find((i) => i.id === "nl.pronoun.object#cloze-0");
    expect(item!.options[item!.answer]).toBe("je");
    expect(filled(item!)).toBe("Ik zie je elke dag. (jij)");
    expect(item!.options).not.toContain("je ");
    expect(item!.options.filter((o) => o === "je")).toHaveLength(1);
  });

  it("possessive: the cell decides the form, independent of the pool", () => {
    const first = clozeOf("nl.possessive", []).find((i) => i.id === "nl.possessive#cloze-0");
    expect(first!.options[first!.answer]).toBe("mijn");
    expect(filled(first!)).toBe("Dit is mijn boek. (ik)");
    const plural = clozeOf("nl.possessive", []).find((i) => i.id === "nl.possessive#cloze-3");
    expect(plural!.options[plural!.answer]).toBe("ons");
  });

  it("paradigmOf reads the subject paradigm from `pronouns` and the others from `paradigms`", () => {
    expect(paradigmOf(nl.language, "pronouns")?.["sg.1"]).toBe("ik");
    expect(paradigmOf(nl.language, "objectPronouns")?.["sg.2"]).toBe("je");
    expect(paradigmOf(nl.language, "nope")).toBeUndefined();
  });
});

describe("sequence items (declared sentences and matched examples)", () => {
  it("declared sentences become tokens in their correct order", () => {
    const items = sequenceOf("nl.er", []);
    const tokens = items.map((i) => i.tokens.join(" "));
    expect(tokens).toContain("Er is een hond in de tuin.");
    expect(tokens).toContain("Er zijn twee katten in huis.");
  });

  it("separable verbs: the declared sentences put the particle at the end of the clause", () => {
    const items = sequenceOf("nl.verb.separable", ["verb.getup"]);
    const sentences = items.map((i) => i.tokens.join(" "));
    expect(sentences).toContain("Ik bel mijn moeder vanavond op.");
    expect(sentences.every((s) => /(op|aan|terug|af|uit|mee|weg|vast)\.$/.test(s))).toBe(true);
  });

  it("er: lexeme examples matching the pattern become sequence items (Er zijn veel mensen.)", () => {
    const pool = nl.lexicon.filter((l) => l.examples.some((x) => x.text === "Er zijn veel mensen.")).map((l) => l.concept);
    expect(pool.length).toBeGreaterThan(0);
    const tokens = sequenceOf("nl.er", pool).map((i) => i.tokens.join(" "));
    expect(tokens).toContain("Er zijn veel mensen.");
  });

  it("time order: a declared sentence keeps time, manner, place", () => {
    const items = sequenceOf("nl.time.order", []);
    expect(items.map((i) => i.tokens.join(" "))).toContain("Ik ga morgen met de trein naar school.");
  });

  it("only sentences within the token limits are offered", () => {
    const tooLong = sequenceOf("nl.time.order", []).map((i) => i.tokens.length);
    expect(Math.max(...tooLong)).toBeLessThanOrEqual(cfg.maxSequenceTokens);
  });
});

describe("lesson items", () => {
  it("a lesson without grammar points gets exactly the vocabulary items of its game", () => {
    const speech = getGameMeta("speech-bubble")!;
    const lessonIds = ["verb.work", "verb.go", "adj.big", "food.apple"];
    const plain = generateItems(speech, ctx(), lessonIds, 8);
    expect(generateLessonItems(speech, ctx(), lessonIds, [], 8)).toEqual(plain);
  });

  it("grammar items come first and fill the game up to its limit", () => {
    const speech = getGameMeta("speech-bubble")!;
    // Two past forms per verb: the whole lexicon gives enough items for the game minimum (8).
    const items = generateLessonItems(speech, ctx(), allNl, [point("nl.past.simple")], 8);
    expect(items.length).toBeGreaterThan(0);
    expect(cardIdOf(items[0].id)).toBe("nl.past.simple");
    expect(items.length).toBeLessThanOrEqual(8);
  });
});

describe("German and English forms are filled (Präteritum, past, comparatives)", () => {
  const form = (target: LanguageBundle, concept: string, key: string) =>
    target.lexicon.find((l) => l.concept === concept)?.forms[key];

  it("German Präteritum by person, including a separable particle", () => {
    expect(form(de, "verb.work", "past.sg.1")).toBe("arbeitete");
    expect(form(de, "verb.work", "past.sg.2")).toBe("arbeitetest");
    expect(form(de, "verb.work", "past.pl.1")).toBe("arbeiteten");
    expect(form(de, "verb.work", "participle")).toBe("gearbeitet");
    expect(form(de, "verb.getup", "past.sg.2")).toBe("standst auf");
    expect(form(de, "verb.be", "past.sg.1")).toBe("war");
  });

  it("English past is one form, with the irregular participle", () => {
    expect(form(en, "verb.go", "past")).toBe("went");
    expect(form(en, "verb.go", "participle")).toBe("gone");
  });

  it("Dutch adjectives: -e form, regular and irregular comparatives", () => {
    expect(form(nl, "adj.big", "inflected")).toBe("grote");
    expect(form(nl, "adj.busy", "comparative")).toBe("drukker");
    expect(form(nl, "adj.good", "superlative")).toBe("best");
  });
});
