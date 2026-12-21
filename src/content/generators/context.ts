import type { Concept, Dialogue, Language, LanguageBundle, Lexeme, Scalar } from "../types";
import type { Rng } from "../../learning/types";

/** Everything a generator needs. Built once per (target, source) course; generators stay pure. */
export interface GenContext {
  target: LanguageBundle;
  /** Language the learner reads prompts in; null = target-only prompts. */
  source: LanguageBundle | null;
  concepts: ReadonlyMap<string, Concept>;
  rng: Rng;
  /** Where built audio lives (public/assets/audio/<lang>/<concept>.ogg). */
  audioBase: string;
  /** Set when the active lesson is a dialogue lesson: its shapes are generated from this dialogue first. */
  dialogue?: Dialogue;
  /** UI language for dialogue question prompts (en when unset). */
  uiLang?: string;
  /** Reader-facing label of a form cell ("past.sg" -> "past, singular"); the raw key when unset. */
  formLabel?: (key: string) => string;
}

export interface Entry {
  conceptId: string;
  concept: Concept | undefined;
  lexeme: Lexeme;
  /** Source-language lexeme for the same concept, when a source language is set. */
  gloss: Lexeme | null;
}

export function createContext(
  target: LanguageBundle,
  source: LanguageBundle | null,
  concepts: readonly Concept[],
  rng: Rng,
  audioBase = "assets/audio",
): GenContext {
  return { target, source, concepts: new Map(concepts.map((c) => [c.id, c])), rng, audioBase };
}

/** Card id of a generated game item: ids look like `<conceptId>#<variant>`. */
export const cardIdOf = (itemId: string): string => itemId.split("#")[0];
export const itemId = (conceptId: string, variant: string): string => `${conceptId}#${variant}`;

/** Lexicon entries in the order of `conceptIds`; unknown concepts and, when a source is set, unglossed ones are dropped. */
export function entriesFor(ctx: GenContext, conceptIds: readonly string[], needGloss = false): Entry[] {
  const byConcept = new Map(ctx.target.lexicon.map((l) => [l.concept, l]));
  const gloss = new Map((ctx.source?.lexicon ?? []).map((l) => [l.concept, l]));
  const out: Entry[] = [];
  for (const conceptId of conceptIds) {
    const lexeme = byConcept.get(conceptId);
    if (!lexeme) continue;
    const g = gloss.get(conceptId) ?? null;
    if (needGloss && ctx.source && !g) continue;
    out.push({ conceptId, concept: ctx.concepts.get(conceptId), lexeme, gloss: g });
  }
  return out;
}

/** Declared article for a feature value, e.g. de gender m -> "der", nl gender neuter -> "het". */
export function articleFor(language: Language, value: Scalar | undefined, kind = "definite"): string | null {
  if (value === undefined) return null;
  const cell = language.articles[kind]?.[String(value)];
  if (cell === undefined || cell === null) return null;
  if (typeof cell === "string") return cell;
  // A table of forms (e.g. by case): the citation form is the first value the language declares for
  // the feature that applies to articles. Never rely on key order, the built JSON is key-sorted.
  const forms = cell as Record<string, unknown>;
  const declared = Object.values(language.features).find((f) => f.appliesTo.includes("article"))?.values ?? [];
  const key = declared.map(String).find((k) => typeof forms[k] === "string");
  const pick = key !== undefined ? forms[key] : Object.values(forms).find((x) => typeof x === "string");
  return typeof pick === "string" ? pick : null;
}

/** The feature whose values display as articles (if the language declares one). */
export function articleFeature(language: Language): string | null {
  const hit = Object.entries(language.features).find(([, f]) => f.display === "article");
  return hit ? hit[0] : null;
}

/** "der Apfel" when the lexeme's article feature maps to a declared article, otherwise the bare lemma. */
export function withArticle(language: Language, lexeme: Lexeme): string {
  const feat = articleFeature(language);
  const art = feat ? articleFor(language, lexeme.features[feat]) : null;
  return art ? `${art} ${lexeme.lemma}` : lexeme.lemma;
}

export function audioUrl(ctx: GenContext, e: Entry): string | undefined {
  if (!e.lexeme.audio) return undefined;
  const file = e.lexeme.audio === "auto" ? `${e.conceptId}.ogg` : e.lexeme.audio;
  return `${ctx.audioBase}/${ctx.target.language.code}/${file}`;
}

/** Take up to `n` unique items from `pool` that are not `except`, in rng order. */
export function sample<T>(pool: readonly T[], n: number, rng: Rng, except?: (x: T) => boolean): T[] {
  const arr = pool.filter((x) => !except?.(x));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, n);
}

/**
 * Same contract as `sample` (up to `n` unique items, not `except`, uniform), but O(n + skipped) instead of
 * O(pool): it shuffles virtually and only touches the positions it draws. Use it on large pools with small `n`.
 * Returns fewer than `n` items when the pool runs out; a small pool is fine.
 */
export function sampleSparse<T>(pool: readonly T[], n: number, rng: Rng, except?: (x: T) => boolean): T[] {
  const moved = new Map<number, number>(); // position -> pool index, only for positions that were swapped
  const at = (p: number) => moved.get(p) ?? p;
  const out: T[] = [];
  for (let left = pool.length; left > 0 && out.length < n; left--) {
    const p = Math.floor(rng() * left);
    const item = pool[at(p)];
    moved.set(p, at(left - 1));
    if (!except?.(item)) out.push(item);
  }
  return out;
}

/** Put `correct` among `distractors` at a random position; returns options and the answer index. */
export function placeAnswer<T>(correct: T, distractors: readonly T[], rng: Rng): { options: T[]; answer: number } {
  const options = [...distractors];
  const answer = Math.floor(rng() * (options.length + 1));
  options.splice(answer, 0, correct);
  return { options, answer };
}
