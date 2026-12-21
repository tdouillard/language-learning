// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createContext } from "../../src/content/generators";
import { formBuildItems } from "../../src/content/generators/grammar";
import type { Concept, LanguageBundle, Lexeme } from "../../src/content/types";
import { DICTIONARIES, UI_LANGS } from "../../src/i18n/dictionary";
import { formLabeller } from "../../src/session/form-labels";
import { seededRng } from "../../src/learning/rng";
import { loadContent } from "../../tools/content/load";

const concepts: Concept[] = [{ id: "verb.werken", pos: "verb", tags: [], cefr: "A1" }];
const werken: Lexeme = { concept: "verb.werken", lemma: "werken", features: {}, forms: { "past.sg": "werkte" }, examples: [] };
const target: LanguageBundle = {
  language: { code: "nl", name: { en: "Dutch" }, script: "latin", tts: {}, features: {}, articles: {} },
  lexicon: [werken], grammar: [], curriculum: { units: [] }, dialogues: [],
};
const ctx = (formLabel?: (key: string) => string) => ({ ...createContext(target, null, concepts, seededRng(3)), formLabel });

describe("form-build prompts", () => {
  it("name the form with its label in the UI language", () => {
    const [fr] = formBuildItems(ctx(formLabeller("fr")), ["verb.werken"], 5);
    expect(fr.prompt).toBe("werken (passé, singulier)");
    const [en] = formBuildItems(ctx(formLabeller("en")), ["verb.werken"], 5);
    expect(en.prompt).toBe("werken (past, singular)");
  });

  it("fall back to the raw form key when no label is set", () => {
    const [item] = formBuildItems(ctx(), ["verb.werken"], 5);
    expect(item.prompt).toBe("werken (past.sg)");
    expect(item.parts.join("")).toBe(item.target);
  });
});

describe("formLabeller", () => {
  it("returns the label of the language, and the key itself when no language has one", () => {
    expect(formLabeller("nl")("past.sg")).toBe("verleden tijd, enkelvoud");
    expect(formLabeller("de")("participle")).toBe("Partizip II");
    expect(formLabeller("fr")("zz.unknown")).toBe("zz.unknown");
  });

  it("falls back to English for an unset UI language", () => {
    expect(formLabeller(undefined)("past.sg")).toBe("past, singular");
  });
});

describe("form labels in every UI language", () => {
  const content = loadContent(path.resolve(__dirname, "../../content"));

  it("has a label for every form key a course declares in its language.yaml", () => {
    const declared = new Set(
      Object.values(content.languages).flatMap((l) => Object.values(l.language?.forms ?? {}).flat()),
    );
    expect(declared.size).toBeGreaterThan(0);
    for (const ui of UI_LANGS) {
      for (const key of declared) {
        expect(DICTIONARIES[ui][`games.forms.${key}`], `${ui}: ${key}`).toBeDefined();
      }
    }
  });
});
