// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LanguageSchema } from "../../src/content/schemas";
import type { Generator } from "../../src/content/types";
import { loadContent } from "../../tools/content/load";
import { examplesMatching, formKeyProblems, generatorProblems } from "../../tools/content/validateForms";

const content = loadContent(path.resolve(__dirname, "../../content"));
const nlLang = content.languages.nl.language!;
const deLang = content.languages.de.language!;

/* Validator: lexeme form keys must be declared per part of speech; generator fields must be consistent. */
describe("form keys", () => {
  it("accepts declared keys for the part of speech", () => {
    expect(formKeyProblems({ "sg.1": "ik", "past.sg": "x", participle: "y" }, "verb", nlLang)).toEqual([]);
    expect(formKeyProblems({ pl: "x", dim: "y" }, "noun", nlLang)).toEqual([]);
    expect(formKeyProblems({ inflected: "x", comparative: "y" }, "adjective", nlLang)).toEqual([]);
  });

  it("rejects an unknown key, naming the declared ones", () => {
    const [msg] = formKeyProblems({ "past.sg.1": "x" }, "verb", nlLang);
    expect(msg).toContain("unknown form 'past.sg.1' for 'verb'");
    expect(msg).toContain("past.sg, past.pl, participle");
  });

  it("rejects a key on a part of speech with no declared forms (and a plural on a verb)", () => {
    expect(formKeyProblems({ x: "y" }, "pronoun", nlLang)[0]).toContain("no forms are declared for part of speech 'pronoun'");
    expect(formKeyProblems({ pl: "x" }, "verb", nlLang)).toHaveLength(1);
  });

  it("German declares person-specific past forms, English one past form", () => {
    expect(formKeyProblems({ "past.sg.2": "x" }, "verb", deLang)).toEqual([]);
    expect(formKeyProblems({ past: "x" }, "verb", deLang)).toHaveLength(1);
    expect(nlLang.forms?.verb).toContain("past.pl");
  });
});

describe("grammar generator fields", () => {
  const base: Generator = { shape: "cloze", source: { pos: "verb" }, form: "past.sg", frame: "Gisteren ___ ik thuis." };

  it("accepts the generators the A2 Dutch points declare", () => {
    for (const g of content.languages.nl.grammar.flatMap((x) => x.value.generators)) {
      expect(generatorProblems(g, nlLang)).toEqual([]);
    }
  });

  it("requires exactly one blank in a frame", () => {
    expect(generatorProblems({ ...base, frame: "no blank" }, nlLang)).toContain("frame needs exactly one '___' blank");
    expect(generatorProblems({ ...base, frame: "two ___ and ___" }, nlLang)).toContain("frame needs exactly one '___' blank");
  });

  it("requires a declared form for the source part of speech, or lemma", () => {
    expect(generatorProblems({ ...base, form: "past.sg.9" }, nlLang)).toContain("form 'past.sg.9' is not declared for 'verb'");
    expect(generatorProblems({ ...base, form: "lemma" }, nlLang)).toEqual([]);
    expect(generatorProblems({ ...base, source: undefined }, nlLang)).toContain("`form` needs source.pos");
  });

  it("form and frame go together", () => {
    expect(generatorProblems({ ...base, frame: undefined }, nlLang)).toContain("`form` is only read together with `frame`");
    expect(generatorProblems({ shape: "cloze", frame: "a ___" }, nlLang)).toContain("frame needs `form` or `paradigm` + `cell`");
  });

  it("paradigm and cell must exist", () => {
    const p = { shape: "cloze" as const, paradigm: "possessives", cell: "sg.1", frame: "a ___" };
    expect(generatorProblems(p, nlLang)).toEqual([]);
    expect(generatorProblems({ ...p, paradigm: "nope" }, nlLang)).toContain("paradigm 'nope' is not declared in language.yaml");
    expect(generatorProblems({ ...p, cell: "sg.9" }, nlLang)).toContain("cell 'sg.9' is not in paradigm 'possessives'");
    expect(generatorProblems({ ...p, cell: undefined }, nlLang)).toContain("`paradigm` needs `cell`");
    expect(generatorProblems({ ...p, distract: ["nope"] }, nlLang)).toContain("distract paradigm 'nope' is not declared in language.yaml");
  });

  it("sentences and match are for sequence items, and sentences must fit the token limits", () => {
    expect(generatorProblems({ shape: "cloze", sentences: ["Ik ga."] }, nlLang)).toContain("`sentences` and `match` need shape sequence");
    expect(generatorProblems({ shape: "sequence", sentences: ["Ik ga."] }, nlLang)[0]).toContain("has 2 words");
    expect(generatorProblems({ shape: "sequence", match: "(" }, nlLang)[0]).toContain("not a valid regular expression");
  });
});

describe("pattern counts", () => {
  it("counts the examples a match pattern hits; an invalid pattern hits none", () => {
    expect(examplesMatching("^Er (is|zijn)\\b", ["Er is een spin.", "Hallo", "Er zijn twee."])).toBe(2);
    expect(examplesMatching("(", ["x"])).toBe(0);
  });
});

describe("LanguageSchema", () => {
  const minimal = { code: "xx", name: { en: "X" }, script: "latin" };
  it("accepts declared forms and paradigms, and leaves both optional", () => {
    expect(LanguageSchema.parse(minimal).forms).toBeUndefined();
    expect(LanguageSchema.parse({ ...minimal, forms: { verb: ["sg.1"] }, paradigms: { objectPronouns: { "sg.2": "je" } } }).forms?.verb).toEqual(["sg.1"]);
  });
  it("rejects an empty form list", () => {
    expect(() => LanguageSchema.parse({ ...minimal, forms: { verb: [] } })).toThrow();
  });
});
