import { cardIdOf } from "../content/generators";
import type { GameResult } from "../games/types";
import { learningConfig } from "../learning/config";
import { reviewCard, reviewResult } from "../learning/fsrs";
import type { CardState, ItemResult, LearningConfig } from "../learning/types";
import cfg from "./session.config.json";
import type { LearnOutcome, SessionSummary } from "./types";

export interface CardOutcome { cardId: string; correct: boolean; ms: number }

/** One outcome per card: a card seen in several items counts as correct only if every attempt was, with the mean time. */
export function collapseItems(items: readonly ItemResult[]): CardOutcome[] {
  const acc = new Map<string, { correct: boolean; ms: number; n: number }>();
  for (const it of items) {
    const id = cardIdOf(it.itemId);
    const cur = acc.get(id) ?? { correct: true, ms: 0, n: 0 };
    acc.set(id, { correct: cur.correct && it.correct, ms: cur.ms + it.ms, n: cur.n + 1 });
  }
  return [...acc.entries()].map(([cardId, v]) => ({ cardId, correct: v.correct, ms: v.ms / v.n }));
}

export const collapseByCard = (results: readonly GameResult[]): CardOutcome[] =>
  collapseItems(results.flatMap((r) => r.itemResults));

/** FSRS update for every card touched by the items; returns only the changed cards. */
export function applyItems(
  states: Record<string, CardState>,
  items: readonly ItemResult[],
  now: Date,
  config: LearningConfig = learningConfig,
): Record<string, CardState> {
  const updated: Record<string, CardState> = {};
  for (const o of collapseItems(items)) updated[o.cardId] = reviewResult(states[o.cardId] ?? null, o, now, config);
  return updated;
}

export function applyResults(
  states: Record<string, CardState>,
  results: readonly GameResult[],
  now: Date,
  config: LearningConfig = learningConfig,
): Record<string, CardState> {
  return applyItems(states, results.flatMap((r) => r.itemResults), now, config);
}

/**
 * The Learn step's effect. A shown word the learner has never had gets a first review at `learn.introRating`,
 * so the scheduler knows it was seen; a shown word that a check answered takes the check's result instead.
 * Check answers are reviews like game items. Returns only the changed cards.
 */
export function applyLearn(
  states: Record<string, CardState>,
  learn: LearnOutcome,
  now: Date,
  config: LearningConfig = learningConfig,
): Record<string, CardState> {
  const checked = new Set(learn.checks.map((c) => cardIdOf(c.itemId)));
  const intro: Record<string, CardState> = {};
  for (const id of new Set(learn.shown))
    if (!(id in states) && !checked.has(id)) intro[id] = reviewCard(null, config.learn.introRating, now, config);
  return { ...intro, ...applyItems({ ...states, ...intro }, learn.checks, now, config) };
}

/**
 * Summary counts over game items and check answers. A new word is a target-language word (`words`: concept ids of the
 * lexicon) unknown before the session that was shown in the Learn step or answered correctly; each word counts once.
 * Grammar and dialogue cards count for accuracy and total, but are not words.
 */
export function summarize(
  states: Record<string, CardState>,
  results: readonly GameResult[],
  extras: { startedAt: Date; endedAt: Date; learn?: LearnOutcome; words: ReadonlySet<string> },
): SessionSummary {
  const checks = extras.learn?.checks ?? [];
  const items = [...results.flatMap((r) => r.itemResults), ...checks];
  const correct = items.filter((i) => i.correct).length;
  const answeredNew = collapseItems(items).filter((o) => o.correct).map((o) => o.cardId);
  const newWordIds = [...new Set([...(extras.learn?.shown ?? []), ...answeredNew])]
    .filter((id) => !(id in states) && extras.words.has(id));
  const xp = correct * cfg.xpPerCorrect + newWordIds.length * cfg.xpPerNewWord + results.length * cfg.xpPerGame;
  return {
    xp, newWords: newWordIds.length, newWordIds, correct, total: items.length,
    accuracy: items.length ? correct / items.length : 0,
    games: results.map((r) => ({
      gameId: r.gameId, score: r.score,
      accuracy: r.itemResults.length ? r.itemResults.filter((i) => i.correct).length / r.itemResults.length : 0,
    })),
    durationMs: extras.endedAt.getTime() - extras.startedAt.getTime(),
  };
}
