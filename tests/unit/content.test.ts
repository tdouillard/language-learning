// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createContentLoader } from "../../src/content/loader";
import { buildContent } from "../../tools/content/build";
import { csvToLexemes, importCsv, parseCsv } from "../../tools/content/importCsv";
import { loadContent } from "../../tools/content/load";
import { scaffoldLanguage } from "../../tools/content/scaffold";
import { computeStats } from "../../tools/content/stats";
import { validateContent } from "../../tools/content/validate";

const REPO = path.resolve(__dirname, "../..");
const REAL = path.join(REPO, "content");
let tmp: string;
let dir: string;

function write(rel: string, text: string) {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learnings-content-"));
  dir = path.join(tmp, "content");
  fs.cpSync(REAL, dir, { recursive: true });
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("validator on the real content", () => {
  it("has no errors", () => {
    const r = validateContent({ contentDir: REAL });
    expect(r.errors.map((e) => e.message)).toEqual([]);
    expect(Object.keys(r.content.languages).sort()).toEqual(expect.arrayContaining(["de", "en", "nl"]));
  });
});

describe("validator rules", () => {
  const lexicon = (extra: string) => write("languages/de/lexicon/extra.yaml", extra);
  const errors = () => validateContent({ contentDir: dir }).errors.map((e) => e.message);

  it("flags unknown concepts with file and line", () => {
    lexicon("- concept: food.nope\n  lemma: X\n");
    const e = validateContent({ contentDir: dir }).errors.find((i) => i.message.includes("unknown concept"));
    expect(e).toMatchObject({ file: "content/languages/de/lexicon/extra.yaml", line: 1 });
  });
  it("flags undeclared feature keys and values", () => {
    lexicon("- { concept: food.apple, lemma: A, features: { gender: x, colour: red } }\n");
    const e = errors();
    expect(e.some((m) => m.includes("value 'x' not declared"))).toBe(true);
    expect(e.some((m) => m.includes("feature 'colour' is not declared"))).toBe(true);
  });
  it("flags duplicate concept ids", () => {
    write("concepts/dup.yaml", "- { id: food.apple, pos: noun, cefr: A1 }\n");
    expect(errors().some((m) => m.includes("duplicate concept id 'food.apple'"))).toBe(true);
  });
  it("flags unresolved curriculum references", () => {
    write(
      "languages/de/curriculum.yaml",
      `units:\n  - id: de.u1\n    cefr: A1\n    title: { en: x }\n    lessons:\n      - { id: de.u1.l1, concepts: [food.ghost], grammar: [de.nope], unlock: { after: de.zzz } }\n`,
    );
    const e = errors();
    expect(e.some((m) => m.includes("unknown concept 'food.ghost'"))).toBe(true);
    expect(e.some((m) => m.includes("unknown grammar point 'de.nope'"))).toBe(true);
    expect(e.some((m) => m.includes("'de.zzz' is not a lesson id"))).toBe(true);
  });
  it("requires en explanations and only warns for the others", () => {
    write("languages/de/grammar/articles.yaml", "- { id: de.x, cefr: A1, skill: gender, explain: { fr: salut } }\n");
    expect(errors().length).toBeGreaterThan(0);
    write("languages/de/grammar/articles.yaml", "- { id: de.x, cefr: A1, skill: gender, explain: { en: hi } }\n");
    const r = validateContent({ contentDir: dir });
    expect(r.errors.filter((i) => i.file.includes("grammar"))).toEqual([]);
    expect(r.warnings.filter((w) => w.message.includes("no 'fr' explanation"))).toHaveLength(1);
  });
  it("warns (not errors) when audio: auto has no file", () => {
    const r = validateContent({ contentDir: dir, audioDir: path.join(tmp, "audio") });
    expect(r.warnings.some((w) => w.message.includes("audio: auto"))).toBe(true);
    expect(r.errors).toEqual([]);
  });
});

describe("adding a language needs no code", () => {
  it("scaffolds a throwaway 'es' language that validates, builds and loads", async () => {
    scaffoldLanguage(dir, "es");
    expect(validateContent({ contentDir: dir }).errors).toEqual([]);

    write("languages/es/lexicon/food.yaml", "- { concept: food.apple, lemma: manzana, features: { number: sg }, audio: auto }\n");
    const r = validateContent({ contentDir: dir });
    expect(r.errors).toEqual([]);

    const out = path.join(tmp, "out");
    const built = buildContent({ contentDir: dir, outDir: out });
    expect(built.index?.languages.map((l) => l.code)).toContain("es");

    const loader = createContentLoader({
      baseUrl: "http://x/content/",
      fetcher: async (url) => {
        const rel = new URL(url).pathname.replace("/content/", "");
        const text = fs.readFileSync(path.join(out, rel), "utf8");
        return { ok: true, status: 200, json: async () => JSON.parse(text) };
      },
    });
    const bundle = await loader.language("es");
    expect(bundle.lexicon[0]?.lemma).toBe("manzana");
  });
  it("rejects bad codes and existing folders", () => {
    expect(() => scaffoldLanguage(dir, "Spanish")).toThrow();
    expect(() => scaffoldLanguage(dir, "de")).toThrow(/already exists/);
  });
});

describe("build", () => {
  it("emits per-language JSON and a stable hash", () => {
    const a = buildContent({ contentDir: dir, outDir: path.join(tmp, "a") });
    const b = buildContent({ contentDir: dir, outDir: path.join(tmp, "b") });
    expect(a.index?.hash).toMatch(/^[0-9a-f]{12}$/);
    expect(a.index?.hash).toBe(b.index?.hash);
    expect(fs.existsSync(path.join(tmp, "a", "de", "lexicon.json"))).toBe(true);
    write("concepts/more.yaml", "- { id: food.new, pos: noun, cefr: A1 }\n");
    expect(buildContent({ contentDir: dir, outDir: path.join(tmp, "c") }).index?.hash).not.toBe(a.index?.hash);
  });
  it("writes nothing when validation fails", () => {
    write("languages/de/lexicon/bad.yaml", "- { concept: food.ghost, lemma: G }\n");
    const res = buildContent({ contentDir: dir, outDir: path.join(tmp, "o") });
    expect(res.index).toBeNull();
    expect(fs.existsSync(path.join(tmp, "o"))).toBe(false);
  });
});

describe("csv import and stats", () => {
  it("parses quoted cells and ; delimiters", () => {
    expect(parseCsv('a;b\n"x;y";"he said ""hi"""\n')).toEqual([["a", "b"], ["x;y", 'he said "hi"']]);
  });
  it("coerces feature cells to declared values and honours --map", () => {
    const lang = loadContent(dir).languages.de!.language;
    const [lx] = csvToLexemes("id,word,feature.separable,form.pl\nfood.apple,Apfel,true,Äpfel\n", lang, { id: "concept", word: "lemma" });
    expect(lx).toMatchObject({ concept: "food.apple", lemma: "Apfel", features: { separable: true }, forms: { pl: "Äpfel" } });
  });
  it("imports a CSV for a new language and the result validates", () => {
    scaffoldLanguage(dir, "es");
    const csv = path.join(tmp, "words.csv");
    fs.writeFileSync(csv, "concept,lemma,feature.number\nfood.apple,manzana,sg\nfood.bread,pan,sg\n");
    expect(importCsv(dir, "es", csv).count).toBe(2);
    expect(validateContent({ contentDir: dir }).errors).toEqual([]);
    expect(() => importCsv(dir, "es", csv)).toThrow(/already exists/);
  });
  it("computes coverage", () => {
    const s = computeStats(loadContent(dir));
    const real = loadContent(dir).languages.de!.lexicon.length;
    expect(s.de).toMatchObject({ lexemes: real });
    const byCefr = s.de!.byCefr as Record<string, number>;
    expect(byCefr.A1).toBeGreaterThanOrEqual(300);
    expect(byCefr.A2).toBeGreaterThanOrEqual(40);
    expect(byCefr.B1).toBeGreaterThanOrEqual(40);
    expect(Object.values(byCefr).reduce((a, b) => a + b, 0)).toBe(real);
    expect(s.de!.byFeature.gender).toMatchObject({ m: expect.any(Number), f: expect.any(Number), n: expect.any(Number) });
  });
});
