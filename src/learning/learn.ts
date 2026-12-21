import { articleFeature, articleFor, createContext, withArticle } from "../content/generators/context";
import type { GenContext } from "../content/generators/context";
import { illustrations } from "../content/generators/points";
import { findDialogue } from "../content/dialogues";
import { matchesSelector } from "../content/selector";
import type { Concept, Dialogue, DialogueLine, GrammarPoint, LanguageBundle, LearnCard, Lesson, Lexeme, Localized } from "../content/types";
import cfg from "./learn.config.json";
import { dialogueCards } from "./learn-dialogue";

/* Resolves a lesson's "Learn" step into ordered, display-ready cards. Pure: no UI text, no engine code per language. */

export interface WordCard {
  kind: "word";
  conceptId: string;
  lemma: string;
  /** Lemma with its definite article when the language declares one ("de appel"). */
  display: string;
  image?: string;
  audio?: string;
}
export interface RuleCard {
  kind: "rule";
  grammarId: string;
  /** The grammar point's skill. Only a "gender" rule marks its examples' articles (see RuleView). */
  skill: string;
  explain: Localized;
  examples: string[];
}
/** "article": show the lemma, pick its article. "picture": show the image, pick the word. */
export interface CheckCard {
  kind: "check";
  type: "article" | "picture";
  conceptId: string;
  lemma: string;
  image?: string;
  audio?: string;
  options: string[];
  answer: number;
}
/** A dialogue question: options are in the target language; answering it does not change scheduling (no concept). */
export interface ComprehensionCard {
  kind: "check";
  type: "comprehension";
  dialogueId: string;
  prompt: Localized;
  options: string[];
  answer: number;
}
/** A whole dialogue, read line by line (chat style). `lines` keep their order. */
export interface DialogueCard {
  kind: "dialogue";
  dialogueId: string;
  title: Localized;
  cast: string[];
  lines: DialogueLine[];
}
export type LearnCheckCard = CheckCard | ComprehensionCard;
export type LearnItem = WordCard | RuleCard | CheckCard | ComprehensionCard | DialogueCard;

interface Ctx {
  code: string;
  target: LanguageBundle;
  audioBase: string;
  lexemes: Map<string, Lexeme>;
  concepts: Map<string, Concept>;
  grammar: Map<string, GrammarPoint>;
  /** Generator context for grammar illustrations; they never sample, so its rng is inert. */
  gen: GenContext;
}

const one = <T>(x: T | null): T[] => (x ? [x] : []);

function makeCtx(target: LanguageBundle, concepts: readonly Concept[], audioBase: string): Ctx {
  return {
    code: target.language.code,
    target,
    audioBase,
    lexemes: new Map(target.lexicon.map((l) => [l.concept, l])),
    concepts: new Map(concepts.map((c) => [c.id, c])),
    grammar: new Map(target.grammar.map((g) => [g.id, g])),
    gen: createContext(target, null, concepts, () => 0, audioBase),
  };
}

/** Concept ids of the lesson that have a lexeme in the target language, in lesson order (a dialogue's own concepts). */
function lessonConceptIds(lesson: Lesson, ctx: Ctx, concepts: readonly Concept[]): string[] {
  const s = lesson.selector;
  const dialogue = lesson.dialogue !== undefined ? findDialogue(ctx.target.dialogues, lesson.dialogue) : undefined;
  const pool = dialogue?.concepts ?? lesson.concepts ?? concepts.filter((c) => s && matchesSelector(c, s)).map((c) => c.id);
  return pool.filter((id) => ctx.lexemes.has(id)).slice(0, s?.limit);
}

const audioOf = (ctx: Ctx, lx: Lexeme): string | undefined => {
  if (!lx.audio) return undefined;
  const file = lx.audio === "auto" ? `${lx.concept}.ogg` : lx.audio;
  return `${ctx.audioBase}/${ctx.code}/${file}`;
};

const media = (ctx: Ctx, lx: Lexeme) => ({ conceptId: lx.concept, lemma: lx.lemma, image: ctx.concepts.get(lx.concept)?.image, audio: audioOf(ctx, lx) });

/* Picks the answer slot deterministically, so explicit cards do not depend on a random seed. */
const slot = (id: string, n: number): number => [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % n;

function wordCard(ctx: Ctx, id: string): WordCard | null {
  const lx = ctx.lexemes.get(id);
  if (!lx) return null;
  return { kind: "word", display: withArticle(ctx.target.language, lx), ...media(ctx, lx) };
}

function ruleCard(ctx: Ctx, grammarId: string, examples: string[]): RuleCard | null {
  const g = ctx.grammar.get(grammarId);
  return g ? { kind: "rule", grammarId, skill: g.skill, explain: g.explain, examples } : null;
}

const hasArticle = (ctx: Ctx, id: string): boolean => {
  const feat = articleFeature(ctx.target.language);
  const lx = ctx.lexemes.get(id);
  return !!feat && !!lx && articleFor(ctx.target.language, lx.features[feat]) !== null;
};

/** Options are the declared articles of the language (e.g. nl: de, het), answer is the lemma's own article. */
function articleCheck(ctx: Ctx, id: string): CheckCard | null {
  const lang = ctx.target.language;
  const feat = articleFeature(lang);
  const lx = ctx.lexemes.get(id);
  if (!feat || !lx) return null;
  const articles = [...new Set(lang.features[feat].values.map((v) => articleFor(lang, v)).filter((a): a is string => !!a))];
  const art = articleFor(lang, lx.features[feat]);
  if (!art || articles.length < 2) return null;
  return { kind: "check", type: "article", ...media(ctx, lx), options: articles, answer: articles.indexOf(art) };
}

/** Shows the target concept's picture; distractors are same-pos lexemes from `pool`, the target goes in a fixed slot. */
function pictureCheck(ctx: Ctx, id: string, pool: string[]): CheckCard | null {
  const lang = ctx.target.language;
  const lx = ctx.lexemes.get(id);
  const pos = ctx.concepts.get(id)?.pos;
  if (!lx) return null;
  const wrong = [...new Set(pool)]
    .filter((x) => x !== id && ctx.concepts.get(x)?.pos === pos)
    .map((x) => ctx.lexemes.get(x))
    .filter((l): l is Lexeme => !!l)
    .slice(0, cfg.checkOptions - 1)
    .map((l) => withArticle(lang, l));
  if (wrong.length === 0) return null;
  const answer = slot(id, wrong.length + 1);
  const options = [...wrong];
  options.splice(answer, 0, withArticle(lang, lx));
  return { kind: "check", type: "picture", ...media(ctx, lx), options, answer };
}

/** A gender-type grammar point asks the article of a lesson noun; anything else asks a word-meaning question. */
function grammarCheck(ctx: Ctx, grammarId: string, ids: string[]): CheckCard | null {
  const g = ctx.grammar.get(grammarId);
  if (!g || ids.length === 0) return null;
  const noun = g.skill === "gender" ? ids.find((id) => hasArticle(ctx, id)) : undefined;
  return (noun !== undefined ? articleCheck(ctx, noun) : null) ?? pictureCheck(ctx, ids[0] ?? "", ids);
}

/** A derived rule's examples: the point's own `examples`, else sentences its generators illustrate. Never lexicon sentences. */
function ruleExamples(ctx: Ctx, grammarId: string, ids: string[]): string[] {
  const g = ctx.grammar.get(grammarId);
  if (!g) return [];
  const own = g.examples?.length ? g.examples : illustrations(ctx.gen, g, ids, cfg.maxRuleExamples);
  return own.slice(0, cfg.maxRuleExamples);
}

/** Lessons without `learn` get: first new words, a rule per grammar id, a check per grammar id. */
function derivedCards(lesson: Lesson, ctx: Ctx, ids: string[]): LearnItem[] {
  const words = ids.slice(0, cfg.maxNewWords).flatMap((id) => one(wordCard(ctx, id)));
  const rules = lesson.grammar.flatMap((g) => one(ruleCard(ctx, g, ruleExamples(ctx, g, ids))));
  const checks = lesson.grammar.flatMap((g) => one(grammarCheck(ctx, g, ids)));
  return [...words, ...rules, ...checks];
}

function explicitCard(card: LearnCard, ctx: Ctx, ids: string[]): LearnItem[] {
  switch (card.card) {
    case "word":
      return card.concepts.flatMap((id) => one(wordCard(ctx, id)));
    case "rule":
      return one(ruleCard(ctx, card.grammar, card.examples));
    case "check": {
      if (card.grammar !== undefined) return one(grammarCheck(ctx, card.grammar, ids));
      const listed = card.concepts ?? [];
      return one(pictureCheck(ctx, listed[0] ?? "", [...listed, ...ids]));
    }
  }
}

/** Resolved, ordered cards for a lesson's Learn step. Unresolvable entries are skipped (the validator reports them). */
export function learnCards(lesson: Lesson, target: LanguageBundle, concepts: readonly Concept[], audioBase = "assets/audio"): LearnItem[] {
  if (lesson.dialogue !== undefined) {
    const dialogue: Dialogue | undefined = findDialogue(target.dialogues, lesson.dialogue);
    return dialogue ? dialogueCards(dialogue) : [];
  }
  const ctx = makeCtx(target, concepts, audioBase);
  const ids = lessonConceptIds(lesson, ctx, concepts);
  return lesson.learn ? lesson.learn.flatMap((card) => explicitCard(card, ctx, ids)) : derivedCards(lesson, ctx, ids);
}
