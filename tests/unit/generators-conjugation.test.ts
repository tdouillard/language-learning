// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createContext, generateItems, meetsRequirements } from "../../src/content/generators";
import { paradigmCells, sharesPronoun } from "../../src/content/generators/conjugation";
import type { LanguageBundle } from "../../src/content/types";
import { getGameMeta } from "../../src/games/registry";
import { seededRng } from "../../src/learning/rng";
import { loadContent } from "../../tools/content/load";

const content = loadContent(path.resolve(__dirname, "../../content"));
const concepts = content.concepts.map((c) => c.value);
const conceptIds = concepts.map((c) => c.id);

function bundle(code: string): LanguageBundle {
  const l = content.languages[code];
  return {
    language: l.language!,
    lexicon: l.lexicon.map((x) => x.value),
    grammar: l.grammar.map((x) => x.value),
    dialogues: l.dialogues.map((x) => x.value), curriculum: l.curriculum ?? { units: [] },
  };
}

const meta = getGameMeta("dungeon-doors")!;
const gen = (target: string, seed = 7, count = 20) =>
  generateItems(meta, createContext(bundle(target), bundle("en"), concepts, seededRng(seed)), conceptIds, count);

describe("conjugation generator", () => {
  it("derives paradigm cells from declared verb features only", () => {
    expect(paradigmCells(bundle("de").language)).toEqual(["sg.1", "sg.2", "sg.3", "pl.1", "pl.2", "pl.3"]);
    expect(paradigmCells(bundle("en").language)).toHaveLength(6); // boolean `irregular` is not an axis
  });

  for (const lang of ["de", "nl", "en"]) {
    it(`${lang}: yields well-formed items that meet the game minimum`, () => {
      expect(meetsRequirements(meta, bundle(lang).language)).toBe(true);
      const items = gen(lang);
      expect(items.length).toBeGreaterThanOrEqual(meta.minItems);
      expect(items.length).toBeLessThanOrEqual(meta.maxItems);
      for (const i of items) {
        expect(i.shape).toBe("choice");
        if (i.shape !== "choice") continue;
        expect(new Set(i.options).size).toBe(i.options.length);
        expect(i.options[i.answer]).toBeTruthy();
        expect(i.prompt).toContain("___");
      }
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    });
  }

  it("answers are the declared forms", () => {
    const items = gen("de", 3, 30);
    const forms = new Map(content.languages.de.lexicon.map((x) => [x.value.concept, x.value]));
    const checked = items.filter((i) => i.shape === "choice").map((it) => {
      if (it.shape !== "choice") return false;
      const [concept, cell] = it.id.split("#conj-");
      const lx = forms.get(concept!)!;
      expect(it.options[it.answer]).toBe(lx.forms[cell!]);
      expect(it.prompt).toBe(`${bundle("de").language.pronouns![cell!]} ___ (${lx.lemma})`);
      return true;
    });
    expect(checked.length).toBeGreaterThan(0);
  });

  it("never offers a form that is also valid for the prompt's pronoun", () => {
    const de = bundle("de");
    const lang = { ...de.language, pronouns: { ...de.language.pronouns!, "sg.3": "er/sie/es" } };
    const ctx = createContext({ ...de, language: lang }, null, concepts, seededRng(5));
    const items = generateItems(meta, ctx, conceptIds, 200);
    const forms = new Map(content.languages.de.lexicon.map((x) => [x.value.concept, x.value]));
    let sie = 0;
    for (const it of items) {
      if (it.shape !== "choice" || !it.id.endsWith("#conj-pl.3")) continue;
      sie++;
      const lx = forms.get(it.id.split("#conj-")[0]!)!;
      expect(it.options).not.toContain(lx.forms["sg.3"] === lx.forms["pl.3"] ? "\0" : lx.forms["sg.3"]);
      expect(it.options[it.answer]).toBe(lx.forms["pl.3"]);
    }
    expect(sie).toBeGreaterThan(0);
  });

  it("shares pronouns across cells, including slash alternatives", () => {
    const de = bundle("de").language;
    const en = bundle("en").language;
    expect(sharesPronoun({ ...de, pronouns: { ...de.pronouns!, "sg.3": "er/sie/es" } }, "pl.3", "sg.3")).toBe(true);
    /* The real de data now lists "er/sie/es", so `sie` (pl.3) never gets the singular `hat` as a distractor. */
    expect(sharesPronoun(de, "pl.3", "sg.3")).toBe(true);
    expect(sharesPronoun(de, "sg.1", "sg.3")).toBe(false);
    expect(sharesPronoun(en, "sg.2", "pl.2")).toBe(true);
  });

  it("is deterministic per seed and varies across seeds", () => {
    expect(gen("de", 1)).toEqual(gen("de", 1));
    expect(gen("de", 1)).not.toEqual(gen("de", 2));
  });

  it("returns nothing when the language declares no verb features", () => {
    const lang = { ...bundle("de").language, features: {} };
    const ctx = createContext({ ...bundle("de"), language: lang }, null, concepts, seededRng(1));
    expect(generateItems(meta, ctx, conceptIds, 20)).toEqual([]);
  });
});
