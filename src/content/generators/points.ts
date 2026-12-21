import type { ClozeItem, GameItem, SequenceItem } from "../../games/types";
import type { Generator, GrammarPoint, Language, Lexeme } from "../types";
import cfg from "./generators.config.json";
import { entriesFor, itemId, placeAnswer, sample } from "./context";
import type { Entry, GenContext } from "./context";
import { sentences } from "./grammar";

/* Items a grammar point declares in its `generators` (content data, read here generically). Ids are
 * `<grammarId>#<variant>`, so results feed the grammar point's FSRS card like any other item. */

const BLANK = "___";

/** Word set by name: `pronouns` is the subject paradigm; the others live under language.paradigms. */
export function paradigmOf(lang: Language, name: string): Record<string, string> | undefined {
  return name === "pronouns" ? lang.pronouns : lang.paradigms?.[name];
}

/** The single-word form a lexeme carries for a cell ("lemma" = citation form). Multi-word forms cannot sit in a frame. */
function cellWord(lexeme: Lexeme, form: string): string | undefined {
  const word = form === "lemma" ? lexeme.lemma : lexeme.forms[form];
  return word && !/\s/.test(word) ? word : undefined;
}

/** Pool entries a generator's source selects (pos, cefr, tags, declared feature). */
function sourceEntries(ctx: GenContext, pool: readonly string[], gen: Generator): Entry[] {
  const s = gen.source ?? {};
  return entriesFor(ctx, pool).filter(
    (e) =>
      (!s.pos || e.concept?.pos === s.pos) &&
      (!s.cefr || e.concept?.cefr === s.cefr) &&
      (s.tags ?? []).every((t) => e.concept?.tags.includes(t) ?? false) &&
      (!s.feature || e.lexeme.features[s.feature] !== undefined),
  );
}

/** Exactly clozeOptions-1 distinct wrong words, never the answer or an "a/b" alternative; null when there are too few. */
function wrongWords(words: readonly string[], answer: string, ctx: GenContext): string[] | null {
  const pool = [...new Set(words)].filter((w) => w !== answer && !w.includes("/") && !/\s/.test(w));
  const picked = sample(pool, cfg.clozeOptions - 1, ctx.rng);
  return picked.length === cfg.clozeOptions - 1 ? picked : null;
}

function clozeItem(id: string, frame: string, answer: string, wrong: string[], ctx: GenContext): ClozeItem {
  const at = frame.indexOf(BLANK);
  const { options, answer: index } = placeAnswer(answer, wrong, ctx.rng);
  return { shape: "cloze", id, before: frame.slice(0, at), after: frame.slice(at + BLANK.length), options, answer: index };
}

/** One item per lexeme with the cell: wrong options are its other forms, so the contrast is the grammar itself. */
function lexemeCloze(ctx: GenContext, point: GrammarPoint, gi: number, gen: Generator, pool: readonly string[]): ClozeItem[] {
  const out: ClozeItem[] = [];
  for (const e of sourceEntries(ctx, pool, gen)) {
    const answer = cellWord(e.lexeme, gen.form!);
    if (!answer) continue;
    const wrong = wrongWords([e.lexeme.lemma, ...Object.values(e.lexeme.forms)], answer, ctx);
    if (wrong) out.push(clozeItem(itemId(point.id, `cloze-${gi}-${e.conceptId}`), gen.frame!, answer, wrong, ctx));
  }
  return out;
}

/** One item from a paradigm cell; wrong options are the other cells of the named paradigms (e.g. object vs subject). */
function paradigmCloze(ctx: GenContext, point: GrammarPoint, gi: number, gen: Generator): ClozeItem[] {
  const lang = ctx.target.language;
  const answer = paradigmOf(lang, gen.paradigm!)?.[gen.cell!];
  if (!answer) return [];
  const words = (gen.distract ?? [gen.paradigm!]).flatMap((name) => Object.values(paradigmOf(lang, name) ?? {}));
  const wrong = wrongWords(words, answer, ctx);
  return wrong ? [clozeItem(itemId(point.id, `cloze-${gi}`), gen.frame!, answer, wrong, ctx)] : [];
}

/** Sequence items from declared sentences and from lexeme examples (of known words) matching `match`. */
function sequenceFrom(ctx: GenContext, point: GrammarPoint, gi: number, gen: Generator, pool: readonly string[]): SequenceItem[] {
  const matched = gen.match ? matchingExamples(ctx, pool, gen.match) : [];
  const texts = [...(gen.sentences ?? []), ...matched];
  return texts.flatMap((text, k) => {
    const tokens = text.split(/\s+/).filter(Boolean);
    if (tokens.length < cfg.minSequenceTokens || tokens.length > cfg.maxSequenceTokens) return [];
    return [{ shape: "sequence" as const, id: itemId(point.id, `seq-${gi}-${k}`), tokens }];
  });
}

function matchingExamples(ctx: GenContext, pool: readonly string[], pattern: string): string[] {
  const re = new RegExp(pattern, "u");
  return sentences(ctx, pool).map((s) => s.text).filter((t) => re.test(t));
}

/* Sentences that illustrate a point, from its own generators only: declared `sentences`, and cloze frames filled with
 * their answer (a lesson word's form, or a paradigm cell). Lexicon examples are not used: they are not about the rule. */
const FRAME_HINT = /\s*\([^)]*\)\s*$/;
const filled = (frame: string, answer: string): string => frame.replace(FRAME_HINT, "").replace(BLANK, answer);

/** Up to `limit` distinct illustrating sentences of a grammar point. Never samples, so the rng of `ctx` is not used. */
export function illustrations(ctx: GenContext, point: GrammarPoint, pool: readonly string[], limit: number): string[] {
  const lang = ctx.target.language;
  const out = point.generators.flatMap((gen): string[] => {
    if (gen.sentences) return gen.sentences;
    const { frame, form, paradigm, cell } = gen;
    if (frame === undefined) return [];
    if (paradigm !== undefined) {
      const answer = cell === undefined ? undefined : paradigmOf(lang, paradigm)?.[cell];
      return answer ? [filled(frame, answer)] : [];
    }
    if (form === undefined) return [];
    return sourceEntries(ctx, pool, gen).flatMap((e) => {
      const word = cellWord(e.lexeme, form);
      return word ? [filled(frame, word)] : [];
    });
  });
  return [...new Set(out)].slice(0, limit);
}

/** Whether a declared generator can yield items at all: a shape and fields `grammarItems` reads. */
export const feedsItems = (gen: Generator): boolean =>
  (gen.shape === "cloze" && gen.frame !== undefined && (gen.paradigm !== undefined || gen.form !== undefined)) ||
  (gen.shape === "sequence" && (gen.sentences !== undefined || gen.match !== undefined));

/**
 * Items declared by the lesson's grammar points for one game shape, in lesson order, at most `limit`.
 * Only generators whose shape matches are read; the others are declarative for now.
 */
export function grammarItems(ctx: GenContext, points: readonly GrammarPoint[], shape: string, pool: readonly string[], limit: number): GameItem[] {
  const out: GameItem[] = [];
  for (const point of points) {
    point.generators.forEach((gen, gi) => {
      if (gen.shape !== shape || out.length >= limit) return;
      let items: GameItem[] = [];
      if (gen.frame !== undefined && gen.paradigm !== undefined) items = paradigmCloze(ctx, point, gi, gen);
      else if (gen.frame !== undefined && gen.form !== undefined) items = lexemeCloze(ctx, point, gi, gen, pool);
      else if (gen.sentences || gen.match) items = sequenceFrom(ctx, point, gi, gen, pool);
      out.push(...items.slice(0, limit - out.length));
    });
  }
  return out;
}
