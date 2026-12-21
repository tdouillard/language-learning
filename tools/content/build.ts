import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ContentIndex } from "../../src/content/types";
import { validateContent, type Report, type ValidateOptions } from "./validate";

export interface BuildOptions extends ValidateOptions {
  /** Output folder, normally public/content. */
  outDir: string;
}

export interface BuildResult {
  report: Report;
  index: ContentIndex | null;
  files: string[];
}

const HASH_LENGTH = 12;

function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v as object).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sortKeys(x)]));
  }
  return v;
}

/* Validate, then emit public/content/<lang>/*.json + index.json. Nothing is written when validation has errors. */
export function buildContent(o: BuildOptions): BuildResult {
  const report = validateContent(o);
  if (report.errors.length) return { report, index: null, files: [] };
  const c = report.content;
  const outputs = new Map<string, unknown>();
  outputs.set("concepts.json", c.concepts.map((x) => x.value));
  if (c.achievements.length) outputs.set("achievements.json", c.achievements.map((x) => x.value));
  if (c.translator) outputs.set("translator.json", c.translator);

  const languages: ContentIndex["languages"] = [];
  for (const [code, L] of Object.entries(c.languages)) {
    const files = {
      language: `${code}/language.json`, lexicon: `${code}/lexicon.json`, grammar: `${code}/grammar.json`,
      curriculum: `${code}/curriculum.json`, dialogues: `${code}/dialogues.json`,
    };
    outputs.set(files.language, L.language);
    outputs.set(files.lexicon, L.lexicon.map((x) => x.value));
    outputs.set(files.grammar, L.grammar.map((x) => x.value));
    outputs.set(files.curriculum, L.curriculum);
    outputs.set(files.dialogues, L.dialogues.map((x) => x.value));
    languages.push({ code, name: L.language!.name, files });
  }

  const serialized = new Map([...outputs].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, JSON.stringify(sortKeys(v))]));
  const hash = crypto.createHash("sha256");
  for (const [k, text] of serialized) hash.update(`${k}\0${text}\0`);
  const index: ContentIndex = {
    hash: hash.digest("hex").slice(0, HASH_LENGTH),
    concepts: "concepts.json",
    ...(outputs.has("achievements.json") ? { achievements: "achievements.json" } : {}),
    ...(outputs.has("translator.json") ? { translator: "translator.json" } : {}),
    languages,
  };

  fs.rmSync(o.outDir, { recursive: true, force: true });
  const written: string[] = [];
  for (const [rel, text] of [...serialized, ["index.json", JSON.stringify(index)] as const]) {
    const abs = path.join(o.outDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text);
    written.push(rel);
  }
  return { report, index, files: written };
}
