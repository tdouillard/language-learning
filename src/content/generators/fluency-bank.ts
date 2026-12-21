import { learningConfig } from "../../learning/config";
import type { Rng } from "../../learning/types";
import cfg from "./fluency-bank.config.json";
import { articleFeature, articleFor, audioUrl, entriesFor, placeAnswer, sample, sampleSparse } from "./context";
import type { Entry, GenContext } from "./context";
import { corrupt } from "./grammar";
import type { Scalar } from "../types";

/* CEFR-leveled question bank for the fluency test. Driven only by declared features, lexicon data and concept CEFR. */

export type QuestionKind =
  | "word-to-meaning" | "meaning-to-word" | "article" | "feature" | "form" | "spot"
  | "listen-word" | "listen-spell" | "listen-sentence" | "read-word" | "cloze";

export interface FluencyQuestion {
  id: string;
  skill: string;
  /** 0..maxLevel, the staircase level this question is asked at. */
  level: number;
  kind: QuestionKind;
  /** e.g. "de.gender": the learner's weak spot when answered wrongly. */
  feature?: string;
  /** Feature name behind `feature` (for plain-language explanations). */
  featureName?: string;
  /** Word or sentence shown ("____" marks a cloze gap). Empty for pure listening kinds. */
  prompt: string;
  /** Word the learner is asked about inside `prompt` (read-word). */
  word?: string;
  options: string[];
  answer: number;
  audio?: string;
  /** Text to speak (local TTS fallback); also what is revealed when audio cannot play. */
  speak?: string;
}

export interface FluencyBank {
  lang: string;
  questions: FluencyQuestion[];
  /** Skills that have at least one question. */
  skills: string[];
  /** skill -> number of questions per level (index = level). */
  coverage: Record<string, number[]>;
  /** Levels with no question of their own in a skill that has some: the page falls back to the nearest level. */
  degraded: { skill: string; level: number }[];
  /** Skills with fewer questions than the test asks per skill. */
  thin: string[];
}

const MAX = learningConfig.fluency.maxLevel;
const clampLevel = (n: number) => Math.min(MAX, Math.max(0, n));

type Variant = "easy" | "hard" | "plain";
const bonus = (v: Variant) => (v === "easy" ? cfg.easyBonus : v === "hard" ? cfg.hardBonus : 0);

function levelOf(e: Entry, kind: QuestionKind, v: Variant): number {
  const base = (cfg.cefrBase as Record<string, number>)[e.concept?.cefr ?? "A1"] ?? 1;
  return clampLevel(base + cfg.kindOffset[kind] + bonus(v));
}

const tagsOf = (e: Entry) => e.concept?.tags ?? [];
/** Tag sets are built once per entry (the bank reuses the same Entry objects for every question). */
const tagSets = new WeakMap<Entry, ReadonlySet<string>>();
const tagSetOf = (e: Entry): ReadonlySet<string> => {
  let set = tagSets.get(e);
  if (!set) { set = new Set(tagsOf(e)); tagSets.set(e, set); }
  return set;
};
const similarity = (a: Entry, b: Entry) => {
  const bTags = tagSetOf(b);
  let shared = 0;
  for (const t of tagsOf(a)) if (bTags.has(t)) shared += 1;
  return shared + (a.concept?.pos === b.concept?.pos ? 1 : 0);
};

/** Easy: unlike words. Hard: the most confusable words. Never the answer itself. Ranks only a bounded random candidate set. */
function distractors(pool: Entry[], e: Entry, v: Variant, rng: Rng): Entry[] {
  const n = (v === "easy" ? cfg.easyOptions : cfg.hardOptions) - 1;
  const others = sampleSparse(pool, cfg.distractorCandidates, rng, (x) => x.conceptId === e.conceptId);
  const dir = v === "hard" ? -1 : 1;
  return others.sort((a, b) => dir * (similarity(e, a) - similarity(e, b))).slice(0, n);
}

const meaning = (e: Entry): string => e.gloss?.lemma ?? "";
const labelOf = (ctx: GenContext, e: Entry): string => {
  const art = articleFeature(ctx.target.language);
  const a = art ? articleFor(ctx.target.language, e.lexeme.features[art]) : null;
  return a ? `${a} ${e.lexeme.lemma}` : e.lexeme.lemma;
};

interface Out { push(q: FluencyQuestion): void }
const variantsFor = (pool: Entry[]): Variant[] => (pool.length > cfg.easyOptions ? ["easy", "hard"] : ["easy"]);

function choiceQuestion(
  out: Out, e: Entry, skill: string, kind: QuestionKind, v: Variant, correct: string, wrong: string[], rng: Rng,
  extra: Partial<FluencyQuestion> = {},
): void {
  const clean = [...new Set(wrong)].filter((w) => w !== correct);
  if (clean.length === 0) return;
  const { options, answer } = placeAnswer(correct, clean, rng);
  out.push({ id: `${e.conceptId}#fl-${kind}-${v}`, skill, level: levelOf(e, kind, v), kind, prompt: "", options, answer, ...extra });
}

function vocab(ctx: GenContext, pool: Entry[], out: Out): void {
  for (const e of pool) {
    for (const v of variantsFor(pool)) {
      const ds = distractors(pool, e, v, ctx.rng);
      choiceQuestion(out, e, "vocab", "word-to-meaning", v, meaning(e), ds.map(meaning), ctx.rng, { prompt: labelOf(ctx, e) });
      choiceQuestion(out, e, "vocab", "meaning-to-word", v, labelOf(ctx, e), ds.map((d) => labelOf(ctx, d)), ctx.rng, { prompt: meaning(e) });
    }
  }
}

function listening(ctx: GenContext, pool: Entry[], out: Out): void {
  for (const e of pool) {
    const audio = audioUrl(ctx, e);
    for (const v of variantsFor(pool)) {
      const ds = distractors(pool, e, v, ctx.rng);
      const common = { audio, speak: e.lexeme.lemma };
      choiceQuestion(out, e, "listening", "listen-word", v, meaning(e), ds.map(meaning), ctx.rng, common);
      choiceQuestion(out, e, "listening", "listen-spell", v, e.lexeme.lemma, ds.map((d) => d.lexeme.lemma), ctx.rng, common);
    }
  }
  const lines = pool.flatMap((e) => e.lexeme.examples.map((x) => ({ e, text: x.text })));
  for (const l of lines) {
    const wrong = sample(lines, cfg.hardOptions - 1, ctx.rng, (x) => x.text === l.text).map((x) => x.text);
    choiceQuestion(out, l.e, "listening", "listen-sentence", "plain", l.text, wrong, ctx.rng, { speak: l.text });
  }
}

const WORD_BEFORE = /[\p{L}\p{M}]$/u;
const WORD_AFTER = /^[\p{L}\p{M}]/u;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * First whole-word, case-insensitive occurrence of `lemma` in `text`. Boundaries are checked on the
 * neighbouring characters: a regex with a Unicode class per lemma costs far more to compile than to run.
 */
function wholeWord(text: string, lemma: string): { index: number; match: string } | null {
  const re = new RegExp(escape(lemma), "giu");
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const end = m.index + m[0].length;
    if (!WORD_BEFORE.test(text.slice(0, m.index)) && !WORD_AFTER.test(text.slice(end))) {
      return { index: m.index, match: m[0] };
    }
    re.lastIndex = m.index + 1;
  }
  return null;
}

function reading(ctx: GenContext, pool: Entry[], out: Out): void {
  for (const e of pool) {
    for (const x of e.lexeme.examples) {
      const hit = wholeWord(x.text, e.lexeme.lemma);
      for (const v of variantsFor(pool)) {
        const ds = distractors(pool, e, v, ctx.rng);
        if (hit) {
          const { index, match } = hit;
          const gapped = `${x.text.slice(0, index)}____${x.text.slice(index + match.length)}`;
          choiceQuestion(out, e, "reading", "cloze", v, match, ds.map((d) => d.lexeme.lemma), ctx.rng, { prompt: gapped });
        }
        choiceQuestion(out, e, "reading", "read-word", v, meaning(e), ds.map(meaning), ctx.rng, { prompt: x.text, word: e.lexeme.lemma });
      }
    }
  }
}

const featureLabel = (ctx: GenContext, name: string, value: Scalar): string => {
  const lang = ctx.target.language;
  return lang.features[name].display === "article" ? (articleFor(lang, value) ?? String(value)) : String(value);
};

function grammar(ctx: GenContext, pool: Entry[], out: Out): void {
  const lang = ctx.target.language;
  for (const [name, f] of Object.entries(lang.features)) {
    if (f.values.some((v) => typeof v === "boolean")) continue; // "true/false" has no readable answer
    const labels = [...new Set(f.values.map((v) => featureLabel(ctx, name, v)))];
    const have = new Set(pool.map((e) => e.lexeme.features[name]).filter((v) => v !== undefined));
    if (have.size < 2 || labels.length < 2 || labels.length > cfg.maxFeatureOptions) continue;
    const kind: QuestionKind = f.display === "article" ? "article" : "feature";
    for (const e of pool) {
      const v = e.lexeme.features[name];
      if (v === undefined) continue;
      const answer = labels.indexOf(featureLabel(ctx, name, v));
      out.push({
        id: `${e.conceptId}#fl-${kind}-${name}`, skill: "grammar", level: levelOf(e, kind, "plain"), kind,
        feature: `${lang.code}.${name}`, featureName: name, prompt: e.lexeme.lemma, options: labels, answer,
        audio: audioUrl(ctx, e),
      });
    }
  }
  formQuestions(ctx, pool, out);
  spotQuestions(ctx, pool, out);
}

/** "Plural of Apfel?" from the declared forms of the lexicon (key = whatever the content calls the form). */
function formQuestions(ctx: GenContext, pool: Entry[], out: Out): void {
  const formsByKey = new Map<string, string[]>();
  for (const x of pool) {
    for (const [key, form] of Object.entries(x.lexeme.forms)) {
      if (!form) continue;
      const list = formsByKey.get(key) ?? [];
      list.push(form);
      formsByKey.set(key, list);
    }
  }
  for (const e of pool) {
    for (const [key, form] of Object.entries(e.lexeme.forms)) {
      const ds = sampleSparse(formsByKey.get(key) ?? [], cfg.hardOptions - 1, ctx.rng, (x) => x === form);
      const q = { prompt: `${e.lexeme.lemma} (${key})`, feature: `${ctx.target.language.code}.forms`, featureName: "forms" };
      choiceQuestion(out, e, "grammar", "form", "plain", form, ds, ctx.rng, q);
      break;
    }
  }
}

/** "Which sentence is correct?": the real example against article-swapped / word-swapped copies. */
function spotQuestions(ctx: GenContext, pool: Entry[], out: Out): void {
  for (const e of pool) {
    for (const x of e.lexeme.examples) {
      const broken = new Set<string>();
      for (let i = 0; i < cfg.spotTries && broken.size < cfg.spotOptions - 1; i++) {
        const b = corrupt(x.text, ctx.target.language, ctx.rng);
        if (b && b !== x.text) broken.add(b);
      }
      const q = { feature: `${ctx.target.language.code}.sentence`, featureName: "sentence" };
      choiceQuestion(out, e, "grammar", "spot", "plain", x.text, [...broken], ctx.rng, q);
    }
  }
}

const GENERATORS: Record<string, (ctx: GenContext, pool: Entry[], out: Out) => void> = { vocab, grammar, listening, reading };

/** Builds every question the course content supports; levels with no content are reported in `degraded`. */
export function buildFluencyBank(ctx: GenContext): FluencyBank {
  const ids = ctx.target.lexicon.map((l) => l.concept);
  const glossed = entriesFor(ctx, ids, true).filter((e) => e.gloss);
  const own = entriesFor(ctx, ids);
  const questions: FluencyQuestion[] = [];
  const seen = new Set<string>();
  const out: Out = { push: (q) => { if (!seen.has(q.id)) { seen.add(q.id); questions.push(q); } } };
  for (const skill of cfg.skills) GENERATORS[skill](ctx, skill === "grammar" ? own : glossed, out);

  const coverage: Record<string, number[]> = {};
  for (const skill of cfg.skills) {
    const counts = Array.from({ length: MAX + 1 }, () => 0);
    for (const q of questions) if (q.skill === skill) counts[q.level] += 1;
    if (counts.some((n) => n > 0)) coverage[skill] = counts;
  }
  const skills = cfg.skills.filter((s) => coverage[s]);
  const degraded = skills.flatMap((skill) => coverage[skill].flatMap((n, level) => (n === 0 ? [{ skill, level }] : [])));
  const thin = skills.filter((s) => coverage[s].reduce((a, b) => a + b, 0) < learningConfig.fluency.itemsPerSkill);
  return { lang: ctx.target.language.code, questions, skills, coverage, degraded, thin };
}

const conceptOf = (id: string) => id.split("#")[0];

/**
 * Next question for a skill: the closest level to the staircase, preferring words not asked yet.
 * `exact` is false when the bank had nothing at that level (graceful degradation).
 */
export function pickQuestion(
  bank: FluencyBank, skill: string, level: number, asked: ReadonlySet<string>, rng: Rng,
): { question: FluencyQuestion; exact: boolean } | null {
  const askedConcepts = new Set([...asked].map(conceptOf));
  const open = bank.questions.filter((q) => q.skill === skill && !asked.has(q.id));
  if (open.length === 0) return null;
  const key = (q: FluencyQuestion) => Math.abs(q.level - level) * 2 + (askedConcepts.has(conceptOf(q.id)) ? 1 : 0);
  const best = Math.min(...open.map(key));
  const ties = open.filter((q) => key(q) === best);
  const question = ties[Math.floor(rng() * ties.length)];
  return { question, exact: question.level === level };
}
