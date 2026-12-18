import fs from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import { LanguageSchema } from "../../src/content/schemas";
import type { Language, Lexeme, Scalar } from "../../src/content/types";
import { readYaml, type Issue } from "./io";

/*
 * CSV -> lexicon YAML. Columns (rename with --map csvColumn=field):
 *   concept, lemma           required
 *   audio                    optional ("auto" or a file name)
 *   feature.<key>            e.g. feature.gender
 *   form.<key>               e.g. form.pl
 *   example, example_concepts  optional example sentence (+ ';'-separated concept ids)
 */

export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const delim = [",", ";", "\t"].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\u{FEFF}/u, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

/* Map a cell onto the declared feature value with the same text (so "true"/"1" become boolean/number). */
function coerce(language: Language | null, key: string, cell: string): Scalar {
  return language?.features[key]?.values.find((v) => String(v) === cell) ?? cell;
}

export function csvToLexemes(text: string, language: Language | null, map: Record<string, string> = {}): Lexeme[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) throw new Error("CSV is empty");
  const cols = header.map((h) => map[h.trim()] ?? h.trim());
  for (const need of ["concept", "lemma"]) if (!cols.includes(need)) throw new Error(`CSV needs a '${need}' column (use --map yourColumn=${need})`);
  return rows.map((r, n) => {
    const get = (c: string) => r[cols.indexOf(c)]?.trim() ?? "";
    const lx: Lexeme = { concept: get("concept"), lemma: get("lemma"), features: {}, forms: {}, examples: [] };
    if (!lx.concept || !lx.lemma) throw new Error(`row ${n + 2}: concept and lemma are required`);
    cols.forEach((c, i) => {
      const cell = r[i]?.trim();
      if (!cell) return;
      if (c.startsWith("feature.")) lx.features[c.slice(8)] = coerce(language, c.slice(8), cell);
      else if (c.startsWith("form.")) lx.forms[c.slice(5)] = cell;
    });
    if (get("audio")) lx.audio = get("audio");
    if (get("example")) lx.examples.push({ text: get("example"), concepts: get("example_concepts").split(";").map((s) => s.trim()).filter(Boolean) });
    return lx;
  });
}

/* Writes content/languages/<lang>/lexicon/<name>.yaml; refuses to overwrite. */
export function importCsv(contentDir: string, lang: string, csvFile: string, map: Record<string, string> = {}): { file: string; count: number } {
  const langDir = path.join(contentDir, "languages", lang);
  if (!fs.existsSync(langDir)) throw new Error(`No such language folder: ${langDir} (run content:new-language ${lang})`);
  const issues: Issue[] = [];
  const src = readYaml(path.join(langDir, "language.yaml"), contentDir, issues);
  const parsed = src ? LanguageSchema.safeParse(src.data) : null;
  const lexemes = csvToLexemes(fs.readFileSync(csvFile, "utf8"), parsed?.success ? parsed.data : null, map);
  const out = path.join(langDir, "lexicon", `${path.basename(csvFile, path.extname(csvFile))}.yaml`);
  if (fs.existsSync(out)) throw new Error(`${out} already exists; rename the CSV or remove the file`);
  const clean = lexemes.map((l) => ({
    concept: l.concept,
    lemma: l.lemma,
    ...(Object.keys(l.features).length ? { features: l.features } : {}),
    ...(Object.keys(l.forms).length ? { forms: l.forms } : {}),
    ...(l.audio ? { audio: l.audio } : {}),
    ...(l.examples.length ? { examples: l.examples } : {}),
  }));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, stringify(clean, { lineWidth: 0 }));
  return { file: out, count: lexemes.length };
}
