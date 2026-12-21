// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cardIdOf, createContext, generateItems } from "../../src/content/generators";
import cfg from "../../src/content/generators/generators.config.json";
import { dialogueCloze, dialogueComprehension, dialogueListen, dialogueSequence } from "../../src/content/generators/dialogue";
import type { Concept, Dialogue, LanguageBundle } from "../../src/content/types";
import type { GameMeta } from "../../src/games/types";
import { seededRng } from "../../src/learning/rng";

const concepts: Concept[] = [
  { id: "food.apple", pos: "noun", tags: ["food"], cefr: "A1" },
  { id: "food.milk", pos: "noun", tags: ["food"], cefr: "A1" },
];

const DLG: Dialogue = {
  id: "t.dlg.cafe",
  cefr: "A2",
  title: { en: "Coffee" },
  cast: ["waiter", "you"],
  concepts: ["food.apple", "food.milk"],
  lines: [
    { who: "waiter", text: "Goedemiddag! Wat wilt u drinken?", translation: { en: "Good afternoon! What would you like?" } },
    { who: "you", text: "Een appel met melk, alstublieft.", translation: { en: "An apple with milk, please." } },
    { who: "waiter", text: "Met suiker?", translation: { en: "With sugar?" } },
  ],
  questions: [{ prompt: { en: "What does the customer order?", fr: "Que commande le client ?" }, options: ["appel", "thee", "bier"], answer: 0 }],
};

const target: LanguageBundle = {
  language: { code: "nl", name: { en: "Dutch" }, script: "latin", tts: {}, features: {}, articles: {} },
  lexicon: [
    { concept: "food.apple", lemma: "appel", features: {}, forms: {}, examples: [] },
    { concept: "food.milk", lemma: "melk", features: {}, forms: {}, examples: [] },
  ],
  grammar: [],
  curriculum: { units: [] },
  dialogues: [DLG],
};

const ctx = (uiLang?: string) => ({ ...createContext(target, null, concepts, seededRng(5)), dialogue: DLG, uiLang });

const meta = (itemShape: GameMeta["itemShape"]): GameMeta => ({
  id: "g", theme: "kitchen", mechanic: "x", skills: [], itemShape, tier: "recognise",
  durationSec: [30, 60], minItems: 1, maxItems: 5, requires: [], titleKey: "x",
} as unknown as GameMeta);

const lineTexts = DLG.lines.map((l) => l.text);

describe("dialogue sequence", () => {
  it("only lines of 3..8 words become items; tokens are the line's words in order", () => {
    const items = dialogueSequence(ctx(), DLG, 10);
    expect(items.map((i) => i.tokens.join(" "))).toEqual([lineTexts[0], lineTexts[1]]);
    expect(items[0].tokens.length).toBeGreaterThanOrEqual(cfg.dialogueMinWords);
    expect(items[0].tokens.length).toBeLessThanOrEqual(cfg.dialogueMaxWords);
  });

  it("items belong to the dialogue's own card, not to its concepts", () => {
    const items = dialogueSequence(ctx(), DLG, 10);
    expect(items.map((i) => i.id)).toEqual(["t.dlg.cafe#dlg-order-0", "t.dlg.cafe#dlg-order-1"]);
    expect(items.map((i) => cardIdOf(i.id))).toEqual([DLG.id, DLG.id]);
  });
});

describe("dialogue cloze", () => {
  it("blanks one plain word of a line; the options hold that word and words of the same dialogue", () => {
    const items = dialogueCloze(ctx(), DLG, 10);
    expect(items.length).toBeGreaterThan(0);
    const words = new Set(DLG.lines.flatMap((l) => l.text.split(/\s+/)).map((w) => w.replace(/[^\p{L}]/gu, "")));
    for (const item of items) {
      const answer = item.options[item.answer];
      expect(item.options).toHaveLength(cfg.clozeOptions);
      expect(new Set(item.options).size).toBe(item.options.length);
      expect(answer.length).toBeGreaterThanOrEqual(cfg.dialogueClozeMinLetters);
      expect(lineTexts).toContain(`${item.before}${answer}${item.after}`);
      for (const option of item.options) expect(words.has(option)).toBe(true);
    }
  });
});

describe("dialogue listen-choose", () => {
  it("the text is a line; the options are that line plus other lines of the dialogue", () => {
    const items = dialogueListen(ctx(), DLG, 10);
    expect(items).toHaveLength(lineTexts.length);
    for (const item of items) {
      expect(lineTexts).toContain(item.text);
      expect(item.options).toHaveLength(cfg.listenOptions);
      expect(item.options[item.answer].label).toBe(item.text);
      const others = item.options.filter((_, i) => i !== item.answer).map((o) => o.label);
      expect(others.every((t) => t !== item.text && lineTexts.includes(t))).toBe(true);
    }
  });
});

describe("dialogue comprehension (choice)", () => {
  it("prompts in the UI language, and the correct option sits at its answer index", () => {
    const [item] = dialogueComprehension(ctx("fr"), DLG, 10);
    expect(item.prompt).toBe("Que commande le client ?");
    expect(item.options[item.answer]).toBe("appel");
    expect([...item.options].sort()).toEqual(["appel", "bier", "thee"]);
  });

  it("falls back to English when the UI language has no prompt", () => {
    const [item] = dialogueComprehension(ctx("de"), DLG, 10);
    expect(item.prompt).toBe("What does the customer order?");
  });
});

describe("generateItems with an active dialogue", () => {
  it("feeds the four dialogue shapes from the dialogue", () => {
    expect(generateItems(meta("sequence"), ctx(), [], 3).every((i) => i.shape === "sequence")).toBe(true);
    expect(generateItems(meta("cloze"), ctx(), [], 3).every((i) => i.shape === "cloze")).toBe(true);
    expect(generateItems(meta("listen-choose"), ctx(), [], 3).every((i) => i.shape === "listen-choose")).toBe(true);
    const choice = generateItems(meta("choice"), ctx("fr"), [], 3);
    expect(choice).toHaveLength(1);
    expect(choice[0]).toMatchObject({ shape: "choice", prompt: "Que commande le client ?" });
  });

  it("other shapes keep the word generators (a word lesson's behaviour)", () => {
    const pairs = generateItems(meta("pair"), ctx(), ["food.apple", "food.milk"], 2);
    expect(pairs.map((p) => p.shape)).toEqual(["pair", "pair"]);
  });

  it("without a dialogue the same shapes come from the word pool", () => {
    const plain = createContext(target, null, concepts, seededRng(5));
    expect(generateItems(meta("sequence"), plain, ["food.apple"], 3)).toEqual([]);
  });
});
