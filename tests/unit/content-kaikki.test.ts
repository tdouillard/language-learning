import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cefrForRank, entriesToContent, glossSlug, importKaikki, parseFreqList } from "../../tools/content/importKaikki";
import { computeStats, formatStats } from "../../tools/content/stats";
import { loadContent } from "../../tools/content/load";
import { validateContent } from "../../tools/content/validate";
import type { Language } from "../../src/content/types";

const REAL = path.resolve(__dirname, "../../content");
const DE = { features: { gender: { values: ["m", "f", "n"], appliesTo: ["noun"] } } } as unknown as Language;

const JSONL = [
  { word: "Hund", pos: "noun", lang_code: "de", tags: ["masculine"], senses: [{ glosses: ["dog (animal)"] }], forms: [{ form: "Hunde", tags: ["plural"] }] },
  { word: "Katze", pos: "noun", lang_code: "de", senses: [{ glosses: ["cat"], tags: ["feminine"] }], forms: [{ form: "Katzen", tags: ["plural"] }] },
  { word: "laufen", pos: "verb", lang_code: "de", senses: [{ glosses: ["to stroll"] }] },
  { word: "Hund", pos: "verb", lang_code: "de", senses: [{ glosses: ["to hound"] }] },
  { word: "und", pos: "conj", lang_code: "de", senses: [{ glosses: ["and"] }] },
  { word: "Haus", pos: "noun", lang_code: "en", senses: [{ glosses: ["house"] }] },
  { word: "Mensch", pos: "noun", lang_code: "de", senses: [{ glosses: ["a very long unhelpful definition here"] }] },
]
  .map((e) => JSON.stringify(e))
  .join("\n");
const FREQ = "# freq\nund 100\nHund 90\nkatze\nlaufen\nhaus\nmensch\n";

describe("kaikki helpers", () => {
  it("reads a frequency list in rank order, deduplicated and capped", () => {
    expect(parseFreqList(FREQ, 3)).toEqual(["und", "hund", "katze"]);
  });
  it("assigns CEFR by rank band", () => {
    expect(cefrForRank(1)).toBe("A1");
    expect(cefrForRank(501)).toBe("A2");
    expect(cefrForRank(99999)).toBe("C2");
  });
  it("makes short English concept slugs and skips long glosses", () => {
    expect(glossSlug({ senses: [{ glosses: ["to stroll"] }] })).toBe("stroll");
    expect(glossSlug({ senses: [{ glosses: ["dog (animal)"] }] })).toBe("dog");
    expect(glossSlug({ senses: [{ glosses: ["inflection of x"] }, { glosses: ["a b c d e"] }] })).toBeNull();
  });
  it("maps entries to concepts and lexemes", () => {
    const r = entriesToContent(JSONL, "de", parseFreqList(FREQ, 10), DE, new Set(["noun.cat"]));
    expect(r.lexemes.map((l) => [l.concept, l.lemma, l.features.gender, l.forms.pl])).toEqual([
      ["noun.dog", "Hund", "m", "Hunde"],
      ["noun.cat", "Katze", "f", "Katzen"],
      ["verb.stroll", "laufen", undefined, undefined],
    ]);
    expect(r.concepts.map((c) => c.id)).toEqual(["noun.dog", "verb.stroll"]);
    expect(r.skipped).toBe(3);
  });
});

describe("importKaikki CLI core", () => {
  let tmp: string;
  let dir: string;
  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learnings-kaikki-"));
    dir = path.join(tmp, "content");
    fs.cpSync(REAL, dir, { recursive: true });
    fs.writeFileSync(path.join(tmp, "de.jsonl"), JSONL);
    fs.writeFileSync(path.join(tmp, "freq.txt"), FREQ);
  });
  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it("writes valid content, records attribution and refuses to overwrite", () => {
    const res = importKaikki(dir, "de", path.join(tmp, "de.jsonl"), path.join(tmp, "freq.txt"), 10);
    expect(res.lexemes).toHaveLength(3);
    expect(validateContent({ contentDir: dir }).errors.map((e) => e.message)).toEqual([]);
    expect(fs.readFileSync(path.join(dir, "ATTRIBUTION.md"), "utf8")).toContain("CC-BY-SA");
    expect(() => importKaikki(dir, "de", path.join(tmp, "de.jsonl"), path.join(tmp, "freq.txt"), 10)).toThrow(/already exists/);
  });
  it("rejects an unknown language and a bad --top", () => {
    expect(() => importKaikki(dir, "xx", "a", "b", 5)).toThrow(/No such language/);
    expect(() => importKaikki(dir, "de", "a", "b", 0)).toThrow(/--top/);
  });
});

describe("stats on the real content", () => {
  it("reports coverage per language, CEFR level and feature", () => {
    const c = loadContent(REAL);
    const s = computeStats(c);
    expect(s.de!.byCefr.A1).toBeGreaterThan(0);
    expect(s.de!.byFeature.gender).toBeDefined();
    expect(formatStats(s, c.concepts.length)).toContain("CEFR:");
  });
});
