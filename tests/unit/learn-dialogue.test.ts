// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DialogueSchema, LessonSchema, UnitSchema } from "../../src/content/schemas";
import type { Concept, Dialogue, LanguageBundle, Lesson } from "../../src/content/types";
import { learnCards } from "../../src/learning/learn";
import { lessonsOf } from "../../src/session/plan";
import { loadContent } from "../../tools/content/load";
import { validateContent } from "../../tools/content/validate";

const REAL = path.resolve(__dirname, "../../content");

const concepts: Concept[] = [
  { id: "food.apple", pos: "noun", tags: ["food"], cefr: "A1" },
  { id: "food.milk", pos: "noun", tags: ["food"], cefr: "A1" },
];

/* A two-speaker dialogue: three lines (the third is too short for games), one question. */
const CAFE: Dialogue = {
  id: "t.dlg.cafe",
  cefr: "A2",
  title: { en: "Coffee", fr: "Café" },
  cast: ["waiter", "you"],
  concepts: ["food.apple", "food.milk"],
  lines: [
    { who: "waiter", text: "Goedemiddag! Wat wilt u drinken?", translation: { en: "Good afternoon! What would you like to drink?" } },
    { who: "you", text: "Een appel met melk, alstublieft.", translation: { en: "An apple with milk, please." } },
    { who: "waiter", text: "Met suiker?", translation: { en: "With sugar?" } },
  ],
  questions: [{ prompt: { en: "What does the customer order?", fr: "Que commande le client ?" }, options: ["appel", "thee", "bier"], answer: 0 }],
};

function bundle(dialogues: Dialogue[], lesson?: Lesson): LanguageBundle {
  return {
    language: { code: "nl", name: { en: "Dutch" }, script: "latin", tts: {}, features: {}, articles: {} },
    lexicon: [
      { concept: "food.apple", lemma: "appel", features: {}, forms: {}, examples: [] },
      { concept: "food.milk", lemma: "melk", features: {}, forms: {}, examples: [] },
    ],
    grammar: [],
    curriculum: { units: lesson ? [{ id: "u1", cefr: "A2", title: { en: "Cafés" }, goal: { en: "Order a drink" }, lessons: [lesson] }] : [] },
    dialogues,
  };
}

const dialogueLesson: Lesson = { id: "t.l1", dialogue: CAFE.id, grammar: [], unlock: { after: null } };

describe("DialogueSchema", () => {
  const minimal = { id: "d", cefr: "A1", title: { en: "Hi" }, cast: ["a", "b"], lines: [{ who: "a", text: "Hoi", translation: { en: "Hi" } }, { who: "b", text: "Hoi", translation: { en: "Hi" } }] };

  it("accepts the documented shape and defaults concepts and questions to []", () => {
    const parsed = DialogueSchema.parse(minimal);
    expect(parsed.concepts).toEqual([]);
    expect(parsed.questions).toEqual([]);
  });

  it("needs at least two speakers and two lines", () => {
    expect(DialogueSchema.safeParse({ ...minimal, cast: ["a"] }).success).toBe(false);
    expect(DialogueSchema.safeParse({ ...minimal, lines: [minimal.lines[0]] }).success).toBe(false);
  });

  it("requires an English translation for every line and an English title", () => {
    const noEn = { ...minimal, lines: [{ who: "a", text: "Hoi", translation: { fr: "Salut" } }, minimal.lines[1]] };
    expect(DialogueSchema.safeParse(noEn).success).toBe(false);
    expect(DialogueSchema.safeParse({ ...minimal, title: { fr: "Bonjour" } }).success).toBe(false);
  });

  it("rejects a CEFR level outside A1..C2 and a negative answer index", () => {
    expect(DialogueSchema.safeParse({ ...minimal, cefr: "Z9" }).success).toBe(false);
    const q = { prompt: { en: "?" }, options: ["a", "b"], answer: -1 };
    expect(DialogueSchema.safeParse({ ...minimal, questions: [q] }).success).toBe(false);
  });
});

describe("lesson and unit fields", () => {
  it("a lesson needs exactly one of concepts, selector or dialogue", () => {
    expect(LessonSchema.safeParse({ id: "l", dialogue: "d" }).success).toBe(true);
    expect(LessonSchema.safeParse({ id: "l" }).success).toBe(false);
    expect(LessonSchema.safeParse({ id: "l", dialogue: "d", concepts: ["food.apple"] }).success).toBe(false);
    expect(LessonSchema.safeParse({ id: "l", dialogue: "d", selector: { cefr: "A1" } }).success).toBe(false);
  });

  it("a unit may declare a localized can-do goal", () => {
    const unit = { id: "u", cefr: "A2", title: { en: "Cafés" }, lessons: [] };
    expect(UnitSchema.parse({ ...unit, goal: { en: "Order a drink" } }).goal).toEqual({ en: "Order a drink" });
    expect(UnitSchema.parse(unit).goal).toBeUndefined();
  });
});

describe("learn cards of a dialogue lesson", () => {
  it("one dialogue card (lines in order, translations kept), then one comprehension check per question", () => {
    const cards = learnCards(dialogueLesson, bundle([CAFE]), concepts);
    expect(cards.map((c) => c.kind)).toEqual(["dialogue", "check"]);
    expect(cards[0]).toEqual({
      kind: "dialogue", dialogueId: "t.dlg.cafe", title: { en: "Coffee", fr: "Café" }, cast: ["waiter", "you"],
      lines: CAFE.lines,
    });
    expect(cards[1]).toEqual({
      kind: "check", type: "comprehension", dialogueId: "t.dlg.cafe", prompt: { en: "What does the customer order?", fr: "Que commande le client ?" },
      options: ["appel", "thee", "bier"], answer: 0,
    });
  });

  it("a dialogue without questions is just the reading card; an unknown dialogue gives no cards", () => {
    expect(learnCards(dialogueLesson, bundle([{ ...CAFE, questions: [] }]), concepts).map((c) => c.kind)).toEqual(["dialogue"]);
    expect(learnCards(dialogueLesson, bundle([]), concepts)).toEqual([]);
  });

  it("the lesson's concepts are the dialogue's concepts that have a lexeme, and the unit title and goal come with it", () => {
    const [info] = lessonsOf(bundle([CAFE], dialogueLesson), concepts);
    expect(info.conceptIds).toEqual(["food.apple", "food.milk"]);
    expect(info.unit).toEqual({ title: { en: "Cafés" }, goal: { en: "Order a drink" } });
  });
});

describe("validator reports dialogue problems", () => {
  let tmp: string;
  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learnings-dialogue-"));
  });
  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const DIALOGUES = `- id: t.dlg.ok
  cefr: A2
  title: { en: "Fine" }
  cast: [waiter, you]
  concepts: [food.apple]
  lines:
    - { who: waiter, text: "Wat wilt u?", translation: { en: "What would you like?" } }
    - { who: you, text: "Appel.", translation: { en: "Apple." } }
  questions:
    - { prompt: { en: "What?" }, options: [appel, thee], answer: 0 }
- id: t.dlg.bad
  cefr: A2
  title: { en: "Bad" }
  cast: [waiter, you]
  concepts: [no.such.concept]
  lines:
    - { who: ghost, text: "Boe.", translation: { en: "Boo." } }
    - { who: you, text: "Hallo.", translation: { en: "Hello." } }
  questions:
    - { prompt: { en: "Pick" }, options: [a, b], answer: 5 }
- id: t.dlg.ok
  cefr: A2
  title: { en: "Again" }
  cast: [waiter, you]
  lines:
    - { who: waiter, text: "Hoi.", translation: { en: "Hi." } }
    - { who: you, text: "Hoi.", translation: { en: "Hi." } }
`;
  const CURRICULUM = `units:
  - id: t.u1
    cefr: A2
    title: { en: Test }
    lessons:
      - { id: t.l1, dialogue: t.dlg.bad }
      - { id: t.l2, dialogue: no.such.dialogue }
      - { id: t.l3, dialogue: t.dlg.ok }
`;

  it("flags an unknown speaker, an out-of-range answer, unknown concepts, duplicate ids and unknown dialogue refs", () => {
    const dir = path.join(tmp, "content");
    fs.cpSync(REAL, dir, { recursive: true });
    fs.mkdirSync(path.join(dir, "languages", "nl", "dialogues"), { recursive: true });
    fs.writeFileSync(path.join(dir, "languages", "nl", "dialogues", "test.yaml"), DIALOGUES);
    fs.writeFileSync(path.join(dir, "languages", "nl", "curriculum.yaml"), CURRICULUM);
    const messages = validateContent({ contentDir: dir }).errors.map((e) => e.message);
    expect(messages).toContain("speaker 'ghost' is not in cast [waiter, you]");
    expect(messages).toContain("answer 5 is out of range (2 options)");
    expect(messages).toContain("unknown concept 'no.such.concept'");
    expect(messages.some((m) => m.startsWith("duplicate dialogue id 't.dlg.ok'"))).toBe(true);
    expect(messages).toContain("unknown dialogue 'no.such.dialogue'");
  });

  it("a dialogue lesson that resolves and a clean dialogue add no errors", () => {
    const dir = path.join(tmp, "content");
    fs.cpSync(REAL, dir, { recursive: true });
    fs.mkdirSync(path.join(dir, "languages", "nl", "dialogues"), { recursive: true });
    fs.writeFileSync(path.join(dir, "languages", "nl", "dialogues", "test.yaml"), DIALOGUES.split("- id: t.dlg.bad")[0]);
    fs.writeFileSync(path.join(dir, "languages", "nl", "curriculum.yaml"), CURRICULUM.replace(/ {6}- \{ id: t\.l[12].*\n/g, ""));
    const r = validateContent({ contentDir: dir });
    expect(r.errors.filter((e) => e.file.includes("dialogues") || e.message.includes("dialogue"))).toEqual([]);
    // The copied tree also holds the real dialogues; only the fixture's ids are checked here.
    expect(loadContent(dir).languages.nl.dialogues.map((d) => d.value.id).filter((id) => id.startsWith("t."))).toEqual(["t.dlg.ok"]);
  });
});
