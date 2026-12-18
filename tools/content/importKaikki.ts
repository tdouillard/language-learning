import fs from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import { LanguageSchema } from "../../src/content/schemas";
import type { Concept, Language, Lexeme } from "../../src/content/types";
import { listFiles, readYaml, type Issue } from "./io";
import cfg from "./kaikki.config.json";

/*
 * Wiktionary (kaikki.org JSONL, CC-BY-SA) -> concepts + lexicon YAML.
 * Only words on the frequency list are taken (rank = line order); CEFR comes from the rank bands in kaikki.config.json.
 * Concept ids are `<pos>.<english gloss>`; an existing concept with the same id is reused, never overwritten.
 */

interface KaikkiForm { form?: string; tags?: string[] }
interface KaikkiSense { glosses?: string[]; tags?: string[] }
export interface KaikkiEntry { word?: string; pos?: string; lang_code?: string; senses?: KaikkiSense[]; forms?: KaikkiForm[]; tags?: string[] }

export function parseFreqList(text: string, top: number): string[] {
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const w = line.trim().split(/\s+/)[0]?.toLowerCase();
    if (w && !w.startsWith("#")) seen.add(w);
    if (seen.size >= top) break;
  }
  return [...seen];
}

export function cefrForRank(rank: number): Concept["cefr"] {
  const band = cfg.cefrBands.find((b) => rank <= b.upToRank);
  return (band?.cefr ?? cfg.fallbackCefr) as Concept["cefr"];
}

/** Short English meaning: first gloss, parentheticals dropped, kept only when it is a few plain words. */
export function glossSlug(entry: KaikkiEntry): string | null {
  for (const sense of entry.senses ?? []) {
    const g = sense.glosses?.[0]?.replace(/\([^)]*\)/g, "").split(/[;,]/)[0]?.trim().toLowerCase();
    if (!g || /^(alternative|obsolete|inflection|plural|genitive|dative|past|present|superlative|comparative)/.test(g)) continue;
    const words = g.replace(/^to /, "").split(/\s+/);
    if (words.length > cfg.maxGlossWords) continue;
    const slug = words.join("-").replace(/[^a-z-]/g, "");
    if (slug) return slug;
  }
  return null;
}

function genderOf(entry: KaikkiEntry, language: Language | null): string | undefined {
  const declared = language?.features.gender?.values.map(String) ?? [];
  const tags = [...(entry.tags ?? []), ...(entry.senses ?? []).flatMap((s) => s.tags ?? [])];
  for (const t of tags) for (const v of (cfg.genderTags as Record<string, string[]>)[t] ?? []) if (declared.includes(v)) return v;
  return undefined;
}

export interface KaikkiResult { concepts: Concept[]; lexemes: Lexeme[]; skipped: number }

export function entriesToContent(
  jsonl: string,
  lang: string,
  freq: string[],
  language: Language | null,
  knownConcepts: ReadonlySet<string> = new Set(),
): KaikkiResult {
  const rank = new Map(freq.map((w, i) => [w, i + 1]));
  const best = new Map<string, KaikkiEntry>();
  for (const line of jsonl.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let e: KaikkiEntry;
    try { e = JSON.parse(line) as KaikkiEntry; } catch { continue; }
    const key = e.word?.toLowerCase();
    if (!key || !rank.has(key) || (e.lang_code && e.lang_code !== lang)) continue;
    if (!(e.pos && e.pos in cfg.posMap) || best.has(key)) continue;
    best.set(key, e);
  }
  const concepts = new Map<string, Concept>();
  const lexemes: Lexeme[] = [];
  const usedConcepts = new Set<string>();
  for (const word of freq) {
    const e = best.get(word);
    const slug = e && glossSlug(e);
    if (!e || !slug || !e.word) continue;
    const pos = (cfg.posMap as Record<string, string>)[e.pos!]!;
    const concept = `${pos}.${slug}`;
    if (usedConcepts.has(concept)) continue;
    usedConcepts.add(concept);
    if (!knownConcepts.has(concept)) concepts.set(concept, { id: concept, pos, tags: [], cefr: cefrForRank(rank.get(word)!) });
    const features: Lexeme["features"] = {};
    const gender = pos === "noun" ? genderOf(e, language) : undefined;
    if (gender) features.gender = gender;
    const plural = e.forms?.find((f) => f.tags?.includes("plural") && f.form && f.form !== "-")?.form;
    lexemes.push({ concept, lemma: e.word, features, forms: plural && pos === "noun" ? { pl: plural } : {}, examples: [] });
  }
  return { concepts: [...concepts.values()], lexemes, skipped: freq.length - lexemes.length };
}

function appendAttribution(contentDir: string, lang: string, count: number): void {
  const file = path.join(contentDir, "ATTRIBUTION.md");
  const head = "# Content attribution\n\nThird-party data in this folder and its licences.\n";
  const prior = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : head;
  const line = `- \`languages/${lang}/lexicon/kaikki.yaml\` (${count} entries): ${cfg.source}, ${cfg.sourceUrl}, licence ${cfg.license}. Derived work stays under the same licence.`;
  if (!prior.includes(line)) fs.writeFileSync(file, `${prior.trimEnd()}\n${line}\n`);
}

/* Writes lexicon/kaikki.yaml and concepts/kaikki-<lang>.yaml; refuses to overwrite either. */
export function importKaikki(contentDir: string, lang: string, jsonlFile: string, freqFile: string, top: number): KaikkiResult & { files: string[] } {
  const langDir = path.join(contentDir, "languages", lang);
  if (!fs.existsSync(langDir)) throw new Error(`No such language folder: ${langDir} (run content:new-language ${lang})`);
  if (!Number.isInteger(top) || top <= 0) throw new Error("--top expects a positive integer");
  const issues: Issue[] = [];
  const src = readYaml(path.join(langDir, "language.yaml"), contentDir, issues);
  const parsed = src ? LanguageSchema.safeParse(src.data) : null;
  const known = new Set<string>();
  for (const f of listFiles(path.join(contentDir, "concepts"), /\.ya?ml$/)) {
    const s = readYaml(f, contentDir, issues);
    if (Array.isArray(s?.data)) for (const c of s.data as { id?: string }[]) if (c.id) known.add(c.id);
  }
  const res = entriesToContent(
    fs.readFileSync(jsonlFile, "utf8"),
    lang,
    parseFreqList(fs.readFileSync(freqFile, "utf8"), top),
    parsed?.success ? parsed.data : null,
    known,
  );
  const lexFile = path.join(langDir, "lexicon", "kaikki.yaml");
  const conFile = path.join(contentDir, "concepts", `kaikki-${lang}.yaml`);
  for (const f of [lexFile, conFile]) if (fs.existsSync(f)) throw new Error(`${f} already exists; remove it first`);
  const lex = res.lexemes.map((l) => ({
    concept: l.concept,
    lemma: l.lemma,
    ...(Object.keys(l.features).length ? { features: l.features } : {}),
    ...(Object.keys(l.forms).length ? { forms: l.forms } : {}),
  }));
  fs.mkdirSync(path.dirname(lexFile), { recursive: true });
  fs.mkdirSync(path.dirname(conFile), { recursive: true });
  fs.writeFileSync(lexFile, stringify(lex, { lineWidth: 0 }));
  fs.writeFileSync(conFile, stringify(res.concepts, { lineWidth: 0 }));
  appendAttribution(contentDir, lang, lex.length);
  return { ...res, files: [lexFile, conFile] };
}
