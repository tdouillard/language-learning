// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LessonSchema } from "../../src/content/schemas";
import type { GrammarPoint, LanguageBundle, Lesson } from "../../src/content/types";
import cfg from "../../src/learning/learn.config.json";
import { learnCards } from "../../src/learning/learn";
import type { LearnItem, RuleCard } from "../../src/learning/learn";
import { loadContent } from "../../tools/content/load";
import { validateContent } from "../../tools/content/validate";

const REAL = path.resolve(__dirname, "../../content");
const content = loadContent(REAL);
const concepts = content.concepts.map((c) => c.value);

function bundle(code: string): LanguageBundle {
  const l = content.languages[code];
  if (!l?.language) throw new Error(`no language ${code}`);
  return {
    language: l.language,
    lexicon: l.lexicon.map((x) => x.value),
    grammar: l.grammar.map((x) => x.value),
    dialogues: l.dialogues.map((x) => x.value), curriculum: l.curriculum ?? { units: [] },
  };
}

function lesson(code: string, id: string): Lesson {
  const found = bundle(code).curriculum.units.flatMap((u) => u.lessons).find((l) => l.id === id);
  if (!found) throw new Error(`no lesson ${id}`);
  return found;
}

const base = { grammar: [], unlock: { after: null } };

describe("worked example: first lessons", () => {
  it("nl: four word cards, the gender rule with two examples, and an article check", () => {
    const cards = learnCards(lesson("nl", "nl.u1.l1"), bundle("nl"), concepts);
    expect(cards.map((c) => c.kind)).toEqual(["word", "word", "word", "word", "rule", "check"]);
    expect(cards[0]).toMatchObject({ kind: "word", conceptId: "food.apple", lemma: "appel", display: "de appel", image: "food/apple", audio: "assets/audio/nl/food.apple.ogg" });
    expect(cards[1]).toMatchObject({ display: "het brood" });
    expect(cards[4]).toMatchObject({ kind: "rule", grammarId: "nl.gender.basic", examples: ["de appel", "het brood"] });
    expect(cards[4].kind === "rule" && cards[4].explain.en).toMatch(/het/);
    expect(cards[5]).toMatchObject({ kind: "check", type: "article", lemma: "appel", options: ["de", "het"], answer: 0 });
  });

  it("de: article options are der/die/das and the example phrases carry their articles", () => {
    const cards = learnCards(lesson("de", "de.u1.l1"), bundle("de"), concepts);
    expect(cards[0]).toMatchObject({ kind: "word", display: "der Apfel" });
    expect(cards[4]).toMatchObject({ kind: "rule", examples: ["der Apfel", "das Brot"] });
    expect(cards[5]).toMatchObject({ kind: "check", type: "article", options: ["der", "die", "das"], answer: 0 });
  });

  it("en: no grammar, so no rule card; the check is a picture question with the answer in options", () => {
    const cards = learnCards(lesson("en", "en.u1.l1"), bundle("en"), concepts);
    expect(cards.map((c) => c.kind)).toEqual(["word", "word", "word", "word", "check"]);
    const check = cards[4];
    expect(check).toMatchObject({ kind: "check", type: "picture", conceptId: "food.apple", image: "food/apple" });
    if (check.kind !== "check") throw new Error("not a check");
    expect(check.options).toHaveLength(cfg.checkOptions);
    expect(check.options[check.answer]).toBe("apple");
    expect(new Set(check.options).size).toBe(check.options.length);
  });
});

describe("derived defaults (lesson without learn)", () => {
  it("words are capped at maxNewWords, then a rule and a check per grammar id", () => {
    const cards = learnCards(lesson("nl", "nl.u2.l1"), bundle("nl"), concepts);
    expect(cards.filter((c) => c.kind === "word")).toHaveLength(cfg.maxNewWords);
    expect(cards.filter((c) => c.kind === "rule").map((c) => c.kind === "rule" && c.grammarId)).toEqual(["nl.number.plural"]);
    expect(cards.filter((c) => c.kind === "check")).toHaveLength(1);
    expect(cards.slice(-2).map((c) => c.kind)).toEqual(["rule", "check"]);
  });

  it("a gender grammar point asks the article of a lesson noun", () => {
    const synthetic: Lesson = { ...base, id: "x", concepts: ["food.bread", "food.apple"], grammar: ["nl.gender.basic"] };
    const cards = learnCards(synthetic, bundle("nl"), concepts);
    expect(cards.map((c) => c.kind)).toEqual(["word", "word", "rule", "check"]);
    expect(cards[3]).toMatchObject({ kind: "check", type: "article", lemma: "brood", options: ["de", "het"], answer: 1 });
  });

  it("selector lessons resolve their concepts and respect limit", () => {
    const synthetic: Lesson = { ...base, id: "s", selector: { tags: ["food"], cefr: "A1", limit: 2 } };
    const words = learnCards(synthetic, bundle("nl"), concepts).filter((c) => c.kind === "word");
    expect(words).toHaveLength(2);
  });
});

describe("rule card examples", () => {
  const point = (over: Partial<GrammarPoint>): GrammarPoint => ({ id: "test.point", cefr: "A1", skill: "grammar", explain: { en: "A test rule." }, generators: [], ...over });
  const withPoint = (code: string, p: GrammarPoint): LanguageBundle => ({ ...bundle(code), grammar: [...bundle(code).grammar, p] });
  const lessonFor = (grammar: string): Lesson => ({ ...base, id: "r", concepts: ["food.apple", "food.bread"], grammar: [grammar] });
  const ruleOf = (cards: LearnItem[]) => cards.find((c): c is RuleCard => c.kind === "rule");
  const lexiconSentences = (code: string) => bundle(code).lexicon.flatMap((l) => l.examples.map((e) => e.text));

  it("uses the grammar point's own examples, never the lesson's lexicon sentences", () => {
    const rule = ruleOf(learnCards(lessonFor("nl.past.simple"), bundle("nl"), concepts));
    expect(rule).toMatchObject({ grammarId: "nl.past.simple", skill: "conjugation", examples: ["Gisteren werkte ik thuis.", "Wij speelden in de tuin."] });
    expect(lexiconSentences("nl").length).toBeGreaterThan(0);
    expect(rule?.examples.some((t) => lexiconSentences("nl").includes(t))).toBe(false);
  });

  it("the past-tense lesson nl.u28.l2 shows past-tense examples and no article chips", () => {
    const rule = ruleOf(learnCards(lesson("nl", "nl.u28.l2"), bundle("nl"), concepts));
    expect(rule?.examples).toEqual(["Gisteren werkte ik thuis.", "Wij speelden in de tuin."]);
  });

  it("without examples or illustrating generators the card has no examples, even when lexicon sentences exist", () => {
    const cards = learnCards(lessonFor("test.bare"), withPoint("nl", point({ id: "test.bare" })), concepts);
    expect(ruleOf(cards)?.examples).toEqual([]);
  });

  it("falls back to the sentences a generator declares, capped at maxRuleExamples", () => {
    const declared = point({ id: "test.declared", generators: [{ shape: "sequence", sentences: ["Ik woon in een grote stad.", "Zij werkt thuis.", "Hij eet."] }] });
    expect(ruleOf(learnCards(lessonFor("test.declared"), withPoint("nl", declared), concepts))?.examples).toEqual(["Ik woon in een grote stad.", "Zij werkt thuis."]);
  });

  it("fills a paradigm cloze frame with its answer and drops the trailing hint", () => {
    const filled = point({ id: "test.filled", generators: [{ shape: "cloze", paradigm: "objectPronouns", cell: "sg.2", frame: "Ik zie ___ elke dag. (jij)" }] });
    expect(ruleOf(learnCards(lessonFor("test.filled"), withPoint("nl", filled), concepts))?.examples).toEqual(["Ik zie je elke dag."]);
  });
});

describe("explicit cards", () => {
  it("skips unresolved concept and grammar ids instead of throwing", () => {
    const synthetic: Lesson = {
      ...base,
      id: "bad",
      concepts: ["food.apple"],
      learn: [
        { card: "word", concepts: ["no.such.concept"] },
        { card: "rule", grammar: "no.such.grammar", examples: ["x"] },
        { card: "check", grammar: "no.such.grammar" },
      ],
    };
    expect(learnCards(synthetic, bundle("nl"), concepts)).toEqual([]);
  });
});

describe("LessonSchema learn cards", () => {
  const parse = (learn: unknown) => LessonSchema.safeParse({ id: "l", concepts: ["food.apple"], learn });

  it("accepts each card shape", () => {
    expect(parse([{ card: "word", concepts: ["food.apple"] }]).success).toBe(true);
    expect(parse([{ card: "rule", grammar: "nl.gender.basic", examples: [] }]).success).toBe(true);
    expect(parse([{ card: "check", grammar: "nl.gender.basic" }]).success).toBe(true);
    expect(parse([{ card: "check", concepts: ["food.apple"] }]).success).toBe(true);
  });

  it("rejects a check with both or neither of grammar and concepts, and unknown card kinds", () => {
    expect(parse([{ card: "check", grammar: "g", concepts: ["food.apple"] }]).success).toBe(false);
    expect(parse([{ card: "check" }]).success).toBe(false);
    expect(parse([{ card: "quiz", concepts: ["food.apple"] }]).success).toBe(false);
  });
});

describe("validator reports unresolved ids inside learn", () => {
  let tmp: string;
  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learnings-learn-"));
  });
  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it("flags an unknown concept and an unknown grammar id", () => {
    const dir = path.join(tmp, "content");
    fs.cpSync(REAL, dir, { recursive: true });
    const file = path.join(dir, "languages", "nl", "curriculum.yaml");
    const text = fs.readFileSync(file, "utf8");
    const anchor = "          - { card: check, grammar: nl.gender.basic }";
    expect(text).toContain(anchor);
    fs.writeFileSync(file, text.replace(anchor, `${anchor}\n          - { card: word, concepts: [no.such.concept] }\n          - { card: rule, grammar: no.such.grammar, examples: [] }`));
    const messages = validateContent({ contentDir: dir }).errors.map((e) => e.message);
    expect(messages).toContain("unknown concept 'no.such.concept'");
    expect(messages).toContain("unknown grammar point 'no.such.grammar'");
  });
});
