import fs from "node:fs";
import path from "node:path";
import { UI_LANGS } from "../../src/content/schemas";
import { matchesSelector } from "../../src/content/selector";
import type { Concept, LearnCard, Lexeme } from "../../src/content/types";
import { formatIssue, type Issue, type YamlFile } from "./io";
import { loadContent, type LoadedContent, type LoadedLanguage, type Sourced } from "./load";
import { examplesMatching, formKeyProblems, generatorProblems } from "./validateForms";

export interface ValidateOptions {
  contentDir: string;
  /** Root used to print file names; defaults to the parent of contentDir. */
  displayRoot?: string;
  /** Where Piper output lives (`<audioDir>/<lang>/<concept>.ogg`). */
  audioDir?: string;
  /** Folder of UI locales (<lang>/<namespace>.json; en is the reference); skipped when missing. */
  uiDir?: string;
  /** Fallback for a game's minItems when config/games.json does not say. */
  minItems?: number;
}

export interface Report {
  errors: Issue[];
  warnings: Issue[];
  issues: Issue[];
  content: LoadedContent;
}

const DEFAULT_MIN_ITEMS = 4;

class Collector {
  constructor(readonly issues: Issue[]) {}
  at(level: Issue["level"], s: Sourced<unknown> | { src: { file: string; lineAt(p: PropertyKey[]): number | undefined } }, p: PropertyKey[], message: string) {
    const src = s.src;
    this.issues.push({ level, file: src.file, line: src.lineAt(p), path: p.map(String).join("."), message });
  }
}

function dupes<T>(items: Sourced<T>[], key: (t: T) => string, what: string, out: Collector) {
  const seen = new Map<string, Sourced<T>>();
  for (const it of items) {
    const k = key(it.value);
    const first = seen.get(k);
    if (first) out.at("error", it, [it.index], `duplicate ${what} '${k}' (first at ${first.src.file}:${first.src.lineAt([first.index]) ?? "?"})`);
    else seen.set(k, it);
  }
}

function checkLexicon(code: string, L: LoadedLanguage, concepts: Map<string, Concept>, o: ValidateOptions, out: Collector) {
  const lang = L.language;
  const seen = new Set<string>();
  const missingAudio: string[] = [];
  for (const it of L.lexicon) {
    const lx: Lexeme = it.value;
    const at = (p: PropertyKey[], m: string, level: Issue["level"] = "error") => out.at(level, it, [it.index, ...p], m);
    const concept = concepts.get(lx.concept);
    if (!concept) at(["concept"], `unknown concept '${lx.concept}'`);
    const dupKey = `${lx.concept}|${lx.lemma}`;
    if (seen.has(dupKey)) at([], `duplicate lexeme '${lx.lemma}' for concept '${lx.concept}'`);
    seen.add(dupKey);
    for (const ex of lx.examples) {
      for (const c of ex.concepts) if (!concepts.has(c)) at(["examples"], `example '${ex.text}' references unknown concept '${c}'`);
    }
    if (lang) {
      for (const msg of formKeyProblems(lx.forms, concept?.pos, lang)) at(["forms"], msg);
      for (const [k, v] of Object.entries(lx.features)) {
        const f = lang.features[k];
        if (!f) at(["features", k], `feature '${k}' is not declared in languages/${code}/language.yaml`);
        else if (!f.values.some((x) => String(x) === String(v))) at(["features", k], `value '${String(v)}' not declared for feature '${k}' (allowed: ${f.values.join(", ")})`);
        else if (concept && !f.appliesTo.includes(concept.pos)) at(["features", k], `feature '${k}' applies to [${f.appliesTo.join(", ")}], not '${concept.pos}'`);
      }
    }
    if (lx.audio === "auto") {
      if (!o.audioDir || !fs.existsSync(path.join(o.audioDir, code, `${lx.concept}.ogg`))) missingAudio.push(lx.concept);
    } else if (lx.audio && o.audioDir && !fs.existsSync(path.join(o.audioDir, code, lx.audio))) {
      at(["audio"], `audio file '${lx.audio}' not found in ${path.join(o.audioDir, code)}`, "warning");
    }
  }
  if (missingAudio.length) {
    const file = L.lexicon[0]!.src.file.replace(/[^/]+$/, "");
    out.issues.push({ level: "warning", file, message: `${missingAudio.length} lexeme(s) with 'audio: auto' have no file yet (run content:audio ${code}): ${missingAudio.slice(0, 3).join(", ")}${missingAudio.length > 3 ? ", …" : ""}` });
  }
}

function checkGrammar(code: string, L: LoadedLanguage, concepts: Map<string, Concept>, minItems: number, out: Collector) {
  dupes(L.grammar, (g) => g.id, "grammar id", out);
  for (const it of L.grammar) {
    const g = it.value;
    for (const ui of UI_LANGS) {
      if (!g.explain[ui]) out.at("warning", it, [it.index, "explain"], `grammar '${g.id}' has no '${ui}' explanation (falls back to en)`);
    }
    g.generators.forEach((gen, gi) => {
      if (L.language) for (const msg of generatorProblems(gen, L.language)) out.at("error", it, [it.index, "generators", gi], msg);
      if (gen.match !== undefined && examplesMatching(gen.match, L.lexicon.flatMap((l) => l.value.examples.map((x) => x.text))) === 0) {
        out.at("warning", it, [it.index, "generators", gi, "match"], `match of '${g.id}' matches no lexeme example in '${code}'`);
      }
      const src = gen.source;
      if (!src) return;
      const feat = src.feature ? L.language?.features[src.feature] : undefined;
      if (src.feature && L.language && !feat) out.at("error", it, [it.index, "generators", gi, "source", "feature"], `feature '${src.feature}' is not declared in languages/${code}/language.yaml`);
      const n = L.lexicon.filter((l) => {
        const c = concepts.get(l.value.concept);
        return c && (!src.pos || c.pos === src.pos) && (!src.cefr || c.cefr === src.cefr) && (!src.tags || src.tags.every((t) => c.tags.includes(t))) && (!src.feature || l.value.features[src.feature] !== undefined)
          && (!gen.form || gen.form === "lemma" || l.value.forms[gen.form] !== undefined);
      }).length;
      const p = [it.index, "generators", gi, "source"];
      if (n === 0) out.at("error", it, p, `generator source of '${g.id}' matches no lexeme`);
      else if (n < minItems) out.at("warning", it, p, `generator source of '${g.id}' yields ${n} item(s), fewer than minItems=${minItems}`);
    });
  }
}

/* Learn cards: every concept must exist and have a lexeme in this language; every grammar id must exist. */
function checkLearn(code: string, cards: LearnCard[], p: PropertyKey[], src: { src: YamlFile }, ctx: { concepts: Map<string, Concept>; withLexeme: Set<string>; grammarIds: Set<string> }, out: Collector) {
  const concept = (c: string, path: PropertyKey[]) => {
    if (!ctx.concepts.has(c)) out.at("error", src, path, `unknown concept '${c}'`);
    else if (!ctx.withLexeme.has(c)) out.at("error", src, path, `concept '${c}' has no lexeme in '${code}'`);
  };
  const grammar = (g: string, path: PropertyKey[]) => {
    if (!ctx.grammarIds.has(g)) out.at("error", src, path, `unknown grammar point '${g}'`);
  };
  cards.forEach((card, ci) => {
    const cp = [...p, "learn", ci];
    if (card.card === "word") card.concepts.forEach((c, k) => concept(c, [...cp, "concepts", k]));
    else if (card.card === "rule") grammar(card.grammar, [...cp, "grammar"]);
    else if (card.grammar !== undefined) grammar(card.grammar, [...cp, "grammar"]);
    else card.concepts?.forEach((c, k) => concept(c, [...cp, "concepts", k]));
  });
}

/* Dialogues: unique ids; every speaker line names a cast member; answers point into their options; concepts exist. */
function checkDialogues(L: LoadedLanguage, concepts: Map<string, Concept>, out: Collector) {
  dupes(L.dialogues, (d) => d.id, "dialogue id", out);
  for (const it of L.dialogues) {
    const d = it.value;
    const at = (p: PropertyKey[], m: string) => out.at("error", it, [it.index, ...p], m);
    d.lines.forEach((line, li) => {
      if (!d.cast.includes(line.who)) at(["lines", li, "who"], `speaker '${line.who}' is not in cast [${d.cast.join(", ")}]`);
    });
    d.questions.forEach((q, qi) => {
      if (q.answer >= q.options.length) at(["questions", qi, "answer"], `answer ${q.answer} is out of range (${q.options.length} options)`);
    });
    d.concepts.forEach((c, ci) => {
      if (!concepts.has(c)) at(["concepts", ci], `unknown concept '${c}'`);
    });
  }
}

function checkCurriculum(code: string, L: LoadedLanguage, concepts: Map<string, Concept>, out: Collector) {
  if (!L.curriculum || !L.curriculumSrc) return;
  const src = { src: L.curriculumSrc };
  const withLexeme = new Set(L.lexicon.map((l) => l.value.concept));
  const grammarIds = new Set(L.grammar.map((g) => g.value.id));
  const dialogueIds = new Set(L.dialogues.map((d) => d.value.id));
  const lessonIds = new Map<string, number[]>();
  const ids = new Set<string>();
  const all: { id: string; after: string | null; p: PropertyKey[] }[] = [];
  L.curriculum.units.forEach((u, ui) => {
    if (ids.has(u.id)) out.at("error", src, ["units", ui, "id"], `duplicate unit id '${u.id}'`);
    ids.add(u.id);
    u.lessons.forEach((l, li) => {
      const p: PropertyKey[] = ["units", ui, "lessons", li];
      if (ids.has(l.id)) out.at("error", src, [...p, "id"], `duplicate lesson id '${l.id}'`);
      ids.add(l.id);
      lessonIds.set(l.id, [ui, li]);
      all.push({ id: l.id, after: l.unlock.after, p });
      for (const [ci, c] of (l.concepts ?? []).entries()) {
        if (!concepts.has(c)) out.at("error", src, [...p, "concepts", ci], `unknown concept '${c}'`);
        else if (!withLexeme.has(c)) out.at("error", src, [...p, "concepts", ci], `concept '${c}' has no lexeme in '${code}'`);
      }
      if (l.selector) {
        const hits = [...concepts.values()].filter((c) => withLexeme.has(c.id) && matchesSelector(c, l.selector!));
        if (!hits.length) out.at("error", src, [...p, "selector"], `selector of lesson '${l.id}' matches no concept that has a '${code}' lexeme`);
      }
      if (l.dialogue !== undefined && !dialogueIds.has(l.dialogue)) out.at("error", src, [...p, "dialogue"], `unknown dialogue '${l.dialogue}'`);
      for (const [gi, g] of l.grammar.entries()) if (!grammarIds.has(g)) out.at("error", src, [...p, "grammar", gi], `unknown grammar point '${g}'`);
      if (l.learn) checkLearn(code, l.learn, p, src, { concepts, withLexeme, grammarIds }, out);
    });
  });
  const after = new Map(all.map((l) => [l.id, l]));
  for (const l of all) {
    if (l.after !== null && !after.has(l.after)) out.at("error", src, [...l.p, "unlock", "after"], `unlock.after '${l.after}' is not a lesson id`);
    const chain = new Set([l.id]);
    for (let cur = l.after; cur && after.has(cur); cur = after.get(cur)!.after) {
      if (chain.has(cur)) { out.at("error", src, [...l.p, "unlock", "after"], `unlock cycle through '${cur}'`); break; }
      chain.add(cur);
    }
  }
}

function flatKeys(v: unknown, prefix = ""): string[] {
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => flatKeys(x, prefix ? `${prefix}.${k}` : k));
  return [prefix];
}

/* UI strings live in <uiDir>/<lang>/<namespace>.json; every en namespace must exist in each language with the same keys. */
function checkUi(uiDir: string | undefined, out: Collector) {
  const enDir = uiDir && path.join(uiDir, "en");
  if (!uiDir || !enDir || !fs.existsSync(enDir)) return;
  const keys = (f: string) => (fs.existsSync(f) ? flatKeys(JSON.parse(fs.readFileSync(f, "utf8"))) : []);
  const rel = path.join(path.basename(path.dirname(uiDir)), path.basename(uiDir));
  for (const file of fs.readdirSync(enDir).filter((f) => f.endsWith(".json"))) {
    const ref = keys(path.join(enDir, file));
    for (const l of UI_LANGS.filter((x) => x !== "en")) {
      const have = new Set(keys(path.join(uiDir, l, file)));
      const missing = ref.filter((k) => !have.has(k));
      if (missing.length) out.issues.push({ level: "warning", file: `${rel}/${l}/${file}`, message: `${missing.length} UI string(s) missing vs en (e.g. ${missing.slice(0, 3).join(", ")})` });
    }
  }
}

export function validateContent(o: ValidateOptions): Report {
  const content = loadContent(o.contentDir, o.displayRoot);
  const out = new Collector(content.issues);
  const concepts = new Map(content.concepts.map((c) => [c.value.id, c.value]));
  dupes(content.concepts, (c) => c.id, "concept id", out);
  dupes(content.achievements, (a) => a.id, "achievement id", out);
  let minItems = o.minItems ?? DEFAULT_MIN_ITEMS;
  const gamesCfg = path.join(path.dirname(o.contentDir), "config", "games.json");
  if (o.minItems === undefined && fs.existsSync(gamesCfg)) {
    const cfg = JSON.parse(fs.readFileSync(gamesCfg, "utf8")) as { defaults?: { minItems?: number } };
    minItems = cfg.defaults?.minItems ?? minItems;
  }
  for (const [code, L] of Object.entries(content.languages)) {
    if (L.language && L.language.code !== code) out.at("error", { src: L.languageSrc! }, ["code"], `code '${L.language.code}' does not match folder '${code}'`);
    checkLexicon(code, L, concepts, o, out);
    checkGrammar(code, L, concepts, minItems, out);
    checkDialogues(L, concepts, out);
    checkCurriculum(code, L, concepts, out);
  }
  if (content.translator) {
    for (const k of Object.keys(content.translator.models)) {
      for (const part of k.split("-")) if (!content.languages[part] && part !== content.translator.pivot) out.at("warning", { src: content.translatorSrc! }, ["models", k], `no content folder for language '${part}'`);
    }
  }
  checkUi(o.uiDir, out);
  const issues = content.issues;
  return { errors: issues.filter((i) => i.level === "error"), warnings: issues.filter((i) => i.level === "warning"), issues, content };
}

export function printReport(r: Report, log: (s: string) => void = console.log): void {
  for (const i of [...r.errors, ...r.warnings]) log(formatIssue(i));
  const langs = Object.keys(r.content.languages).join(", ") || "none";
  log(`\n${r.errors.length} error(s), ${r.warnings.length} warning(s) — languages: ${langs}`);
}
