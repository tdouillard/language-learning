import type { CategorizeItem, ClozeItem, ErrorSpotItem, FormBuildItem, SequenceItem } from "../../games/types";
import cfg from "./generators.config.json";
import { articleFeature, articleFor, entriesFor, itemId, placeAnswer, sample } from "./context";
import type { Entry, GenContext } from "./context";
import type { Language, Scalar } from "../types";

const WORD = "\\p{L}\\p{M}";

/* ---------- categorize ---------- */

interface BinSpec { feature: string; labels: string[]; values: Scalar[] }

function binLabel(lang: Language, feature: string, value: Scalar): string {
  if (lang.features[feature].display === "article") return articleFor(lang, value) ?? String(value);
  return typeof value === "boolean" ? `${feature}: ${value}` : String(value);
}

/** Bins come straight from the feature's declared values (de gender -> der/die/das, nl -> de/het). */
function binSpec(ctx: GenContext, entries: Entry[], forced?: string): BinSpec | null {
  const lang = ctx.target.language;
  const usable = (name: string) => {
    const f = lang.features[name];
    if (!f || f.values.length < 2 || f.values.length > cfg.maxBins) return false;
    const used = new Set(entries.map((e) => e.lexeme.features[name]).filter((v) => v !== undefined));
    return used.size >= 2;
  };
  const name = forced ?? articleFeature(lang) ?? Object.keys(lang.features).find(usable);
  if (!name || !usable(name)) return null;
  const f = lang.features[name];
  const labels: string[] = [];
  const values: Scalar[] = [];
  for (const v of f.values) {
    const label = binLabel(lang, name, v);
    if (labels.includes(label)) continue; // two values sharing one article collapse into one bin
    labels.push(label);
    values.push(v);
  }
  return labels.length >= 2 ? { feature: name, labels, values } : null;
}

export function categorizeByFeature(ctx: GenContext, ids: readonly string[], limit: number, feature?: string): CategorizeItem[] {
  const entries = entriesFor(ctx, ids);
  const spec = binSpec(ctx, entries, feature);
  if (!spec) return [];
  const lang = ctx.target.language;
  const out: CategorizeItem[] = [];
  for (const e of entries) {
    if (out.length >= limit) break;
    const v = e.lexeme.features[spec.feature];
    if (v === undefined) continue;
    const bin = spec.labels.indexOf(binLabel(lang, spec.feature, v));
    if (bin < 0) continue;
    out.push({ shape: "categorize", id: itemId(e.conceptId, `bin-${spec.feature}`), label: e.lexeme.lemma, bins: spec.labels, bin, image: e.concept?.image });
  }
  return out;
}

/** Bins from concept tags that split the pool (e.g. dairy / fruit / drink); each item has exactly one chosen tag. */
export function categorizeByTag(ctx: GenContext, ids: readonly string[], limit: number): CategorizeItem[] {
  const entries = entriesFor(ctx, ids);
  const counts = new Map<string, number>();
  for (const e of entries) for (const t of new Set(e.concept?.tags ?? [])) counts.set(t, (counts.get(t) ?? 0) + 1);
  const candidates = [...counts.entries()]
    .filter(([, n]) => n >= cfg.minTagMembers && n < entries.length)
    .map(([t]) => t)
    .sort();
  // Entries (by index) carrying each candidate tag; `hits[i]` = chosen tags entry i has, `covered` = entries with exactly one.
  const members = candidates.map((t) => entries.flatMap((e, i) => ((e.concept?.tags ?? []).includes(t) ? [i] : [])));
  const hits = new Array<number>(entries.length).fill(0);
  let covered = 0;
  const add = (c: number, delta: 1 | -1) => {
    for (const i of members[c]) {
      if (hits[i] === 1) covered--;
      hits[i] += delta;
      if (hits[i] === 1) covered++;
    }
  };
  // Best 2..maxTagBins tag combination: most items that fall into exactly one bin.
  let chosen: string[] = [];
  let best = 0;
  const combo: number[] = [];
  const walk = (start: number) => {
    if (combo.length >= 2 && covered > best) { best = covered; chosen = combo.map((c) => candidates[c]); }
    if (combo.length >= cfg.maxTagBins) return;
    for (let i = start; i < candidates.length; i++) {
      combo.push(i); add(i, 1);
      walk(i + 1);
      add(i, -1); combo.pop();
    }
  };
  walk(0);
  if (chosen.length < 2) return [];
  const out: CategorizeItem[] = [];
  for (const e of entries) {
    if (out.length >= limit) break;
    const hits = chosen.filter((t) => e.concept?.tags.includes(t));
    if (hits.length !== 1) continue;
    out.push({ shape: "categorize", id: itemId(e.conceptId, "bin-tag"), label: e.lexeme.lemma, bins: chosen, bin: chosen.indexOf(hits[0]), image: e.concept?.image });
  }
  return out;
}

/* ---------- sentences ---------- */

interface Sentence { entry: Entry; text: string }

export function sentences(ctx: GenContext, ids: readonly string[]): Sentence[] {
  return entriesFor(ctx, ids).flatMap((entry) => entry.lexeme.examples.map((x) => ({ entry, text: x.text })));
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function clozeItems(ctx: GenContext, ids: readonly string[], limit: number): ClozeItem[] {
  const all = entriesFor(ctx, ids);
  const out: ClozeItem[] = [];
  for (const s of sentences(ctx, ids)) {
    if (out.length >= limit) break;
    const m = new RegExp(`(^|[^${WORD}])(${escape(s.entry.lexeme.lemma)})(?=[^${WORD}]|$)`, "iu").exec(s.text);
    if (!m) continue;
    const start = m.index + m[1].length;
    const word = m[2];
    const pos = s.entry.concept?.pos;
    const wrong = sample(all, cfg.clozeOptions - 1, ctx.rng, (x) => x.conceptId === s.entry.conceptId || x.concept?.pos !== pos)
      .map((x) => x.lexeme.lemma);
    if (wrong.length === 0) continue;
    const { options, answer } = placeAnswer(word, wrong, ctx.rng);
    out.push({ shape: "cloze", id: itemId(s.entry.conceptId, "cloze"), before: s.text.slice(0, start), after: s.text.slice(start + word.length), options, answer });
  }
  return out;
}

export function sequenceItems(ctx: GenContext, ids: readonly string[], limit: number): SequenceItem[] {
  const out: SequenceItem[] = [];
  for (const s of sentences(ctx, ids)) {
    if (out.length >= limit) break;
    const tokens = s.text.split(/\s+/).filter(Boolean);
    if (tokens.length < cfg.minSequenceTokens || tokens.length > cfg.maxSequenceTokens) continue;
    out.push({ shape: "sequence", id: itemId(s.entry.conceptId, "order"), tokens });
  }
  return out;
}

/* ---------- morphology ---------- */

/** Declared forms split at the longest common prefix with the lemma (Brot + e = Brote). */
export function formBuildItems(ctx: GenContext, ids: readonly string[], limit: number): FormBuildItem[] {
  const out: FormBuildItem[] = [];
  for (const e of entriesFor(ctx, ids)) {
    if (out.length >= limit) break;
    for (const [key, form] of Object.entries(e.lexeme.forms)) {
      let i = 0;
      const lemma = e.lexeme.lemma;
      while (i < lemma.length && i < form.length && lemma[i] === form[i]) i++;
      if (i < cfg.minStemChars || i >= form.length) continue;
      const label = ctx.formLabel?.(key) ?? key;
      out.push({ shape: "form-build", id: itemId(e.conceptId, `form-${key}`), prompt: `${lemma} (${label})`, parts: [form.slice(0, i), form.slice(i)], target: form });
      break;
    }
  }
  return out;
}

/* ---------- error spotting ---------- */

function declaredArticles(lang: Language): string[] {
  const set = new Set<string>();
  for (const kind of Object.values(lang.articles))
    for (const cell of Object.values(kind)) {
      if (typeof cell === "string") set.add(cell);
      else if (cell) for (const v of Object.values(cell)) if (v) set.add(v);
    }
  return [...set];
}

/** Break a sentence: swap in a different declared article, or else swap two neighbouring words. */
export function corrupt(text: string, lang: Language, rng: () => number): string | null {
  const tokens = text.split(/\s+/);
  const articles = declaredArticles(lang);
  const at = tokens.findIndex((t) => articles.some((a) => a.toLowerCase() === t.toLowerCase()));
  if (at >= 0) {
    const cur = tokens[at].toLowerCase();
    const others = articles.filter((a) => a.toLowerCase() !== cur);
    if (others.length) {
      const pick = others[Math.floor(rng() * others.length)];
      tokens[at] = tokens[at][0] === tokens[at][0].toUpperCase() ? pick[0].toUpperCase() + pick.slice(1) : pick;
      return tokens.join(" ");
    }
  }
  if (tokens.length < cfg.minSequenceTokens) return null;
  const i = Math.floor(rng() * (tokens.length - 1));
  if (tokens[i].toLowerCase() === tokens[i + 1].toLowerCase()) return null;
  [tokens[i], tokens[i + 1]] = [tokens[i + 1], tokens[i]];
  return tokens.join(" ");
}

export function errorSpotItems(ctx: GenContext, ids: readonly string[], limit: number): ErrorSpotItem[] {
  const pool = sentences(ctx, ids);
  const out: ErrorSpotItem[] = [];
  for (const s of pool) {
    if (out.length >= limit) break;
    const broken = corrupt(s.text, ctx.target.language, ctx.rng);
    const good = sample(pool, cfg.errorSpotSentences - 1, ctx.rng, (x) => x.text === s.text).map((x) => x.text);
    if (!broken || good.length < cfg.errorSpotSentences - 1) continue;
    const { options, answer } = placeAnswer(broken, good, ctx.rng);
    out.push({ shape: "error-spot", id: itemId(s.entry.conceptId, "error"), sentences: options, wrong: answer });
  }
  return out;
}
