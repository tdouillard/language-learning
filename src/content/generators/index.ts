import type { GameItem, GameMeta } from "../../games/types";
import type { GrammarPoint, Language } from "../types";
import type { GenContext } from "./context";
import { grammarItems } from "./points";
import { caseChoice } from "./case";
import { conjugationChoice } from "./conjugation";
import { categorizeByFeature, categorizeByTag, clozeItems, errorSpotItems, formBuildItems, sequenceItems } from "./grammar";
import { dialogueCloze, dialogueComprehension, dialogueListen, dialogueSequence } from "./dialogue";
import type { DialogueGen } from "./dialogue";
import { articleChoice, listenChoose, spellItems, translationChoice, wordPairs } from "./vocab";

export { cardIdOf, createContext } from "./context";
export type { GenContext } from "./context";

/** A game's declared feature requirements against the course's language.yaml. */
export function meetsRequirements(meta: Pick<GameMeta, "requires">, language: Language): boolean {
  return meta.requires.every((r) => {
    const f = language.features[r.feature];
    return !!f && (!r.display || f.display === r.display);
  });
}

type Gen = (ctx: GenContext, ids: readonly string[], limit: number) => GameItem[];

/** Which generator feeds a game: decided by declared shape, skills and feature requirements only. */
function pickGenerator(meta: GameMeta): Gen | null {
  switch (meta.itemShape) {
    case "listen-choose": return listenChoose;
    case "pair": return wordPairs;
    case "spell": return spellItems;
    case "cloze": return clozeItems;
    case "sequence": return sequenceItems;
    case "form-build": return formBuildItems;
    case "error-spot": return errorSpotItems;
    case "choice":
      if (meta.skills.includes("gender")) return articleChoice;
      if (meta.skills.includes("vocab")) return translationChoice;
      if (meta.skills.includes("grammar") && meta.requires[0]) {
        const feature = meta.requires[0].feature;
        return (c, ids, n) => caseChoice(c, ids, n, feature);
      }
      if (meta.skills.includes("conjugation")) return conjugationChoice;
      return null;
    case "categorize": {
      const feature = meta.requires[0]?.feature;
      return feature ? (c, ids, n) => categorizeByFeature(c, ids, n, feature) : categorizeByTag;
    }
    default: return null;
  }
}

/** Shapes a dialogue lesson feeds from its own lines; other shapes (and an empty result) use the word generators. */
const DIALOGUE_GENS: Partial<Record<string, DialogueGen>> = {
  sequence: dialogueSequence,
  cloze: dialogueCloze,
  "listen-choose": dialogueListen,
  choice: dialogueComprehension,
};

const itemLimit = (meta: GameMeta, count?: number): number =>
  Math.min(meta.maxItems, Math.max(meta.minItems, count ?? meta.minItems));

/** Vocabulary items of one shape (dialogue lines first in a dialogue lesson); no minimum applied. */
function vocabItems(meta: GameMeta, ctx: GenContext, conceptIds: readonly string[], limit: number): GameItem[] {
  const dialogueGen = ctx.dialogue ? DIALOGUE_GENS[meta.itemShape] : undefined;
  const items: GameItem[] = dialogueGen && ctx.dialogue ? dialogueGen(ctx, ctx.dialogue, limit) : [];
  if (items.length > 0) return items;
  const gen = pickGenerator(meta);
  return gen ? gen(ctx, conceptIds, limit) : [];
}

/**
 * Items for one game, drawn from `conceptIds` in order (callers put due/new words first).
 * Returns [] when the language lacks the required features or yields fewer than the game's minimum.
 */
export function generateItems(meta: GameMeta, ctx: GenContext, conceptIds: readonly string[], count?: number): GameItem[] {
  if (!meetsRequirements(meta, ctx.target.language)) return [];
  const items = vocabItems(meta, ctx, conceptIds, itemLimit(meta, count));
  return items.length >= meta.minItems ? items : [];
}

/**
 * Items for one game of a lesson: the lesson's grammar points first (their declared generators of this shape),
 * then vocabulary items of the same shape. Same contract as generateItems.
 */
export function generateLessonItems(
  meta: GameMeta,
  ctx: GenContext,
  conceptIds: readonly string[],
  grammar: readonly GrammarPoint[],
  count?: number,
): GameItem[] {
  if (!meetsRequirements(meta, ctx.target.language)) return [];
  const limit = itemLimit(meta, count);
  const fromGrammar = grammarItems(ctx, grammar, meta.itemShape, conceptIds, limit);
  const rest = limit - fromGrammar.length;
  const items = [...fromGrammar, ...(rest > 0 ? vocabItems(meta, ctx, conceptIds, rest) : [])];
  return items.length >= meta.minItems ? items : [];
}

export const canGenerate = (meta: GameMeta, ctx: GenContext, conceptIds: readonly string[]): boolean =>
  generateItems(meta, ctx, conceptIds).length > 0;
