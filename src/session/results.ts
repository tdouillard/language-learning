import { cardIdOf } from "../content/generators";
import type { GameResult } from "../games/types";
import { learningConfig } from "../learning/config";
import { reviewResult } from "../learning/fsrs";
import type { CardState, LearningConfig } from "../learning/types";
import cfg from "./session.config.json";
import type { SessionSummary } from "./types";

export interface CardOutcome { cardId: string; correct: boolean; ms: number }

/** One outcome per card: a card seen in several games counts as correct only if every attempt was, with the mean time. */
export function collapseByCard(results: readonly GameResult[]): CardOutcome[] {
  const acc = new Map<string, { correct: boolean; ms: number; n: number }>();
  for (const r of results)
    for (const it of r.itemResults) {
      const id = cardIdOf(it.itemId);
      const cur = acc.get(id) ?? { correct: true, ms: 0, n: 0 };
      acc.set(id, { correct: cur.correct && it.correct, ms: cur.ms + it.ms, n: cur.n + 1 });
    }
  return [...acc.entries()].map(([cardId, v]) => ({ cardId, correct: v.correct, ms: v.ms / v.n }));
}

/** FSRS update for every card touched; returns only the changed cards. */
export function applyResults(
  states: Record<string, CardState>,
  results: readonly GameResult[],
  now: Date,
  config: LearningConfig = learningConfig,
): Record<string, CardState> {
  const updated: Record<string, CardState> = {};
  for (const o of collapseByCard(results)) updated[o.cardId] = reviewResult(states[o.cardId] ?? null, o, now, config);
  return updated;
}

export function summarize(
  states: Record<string, CardState>,
  results: readonly GameResult[],
  extras: { startedAt: Date; endedAt: Date },
): SessionSummary {
  const all = results.flatMap((r) => r.itemResults);
  const correct = all.filter((i) => i.correct).length;
  const newWordIds = collapseByCard(results).filter((o) => o.correct && !(o.cardId in states)).map((o) => o.cardId);
  const xp = correct * cfg.xpPerCorrect + newWordIds.length * cfg.xpPerNewWord + results.length * cfg.xpPerGame;
  return {
    xp, newWords: newWordIds.length, newWordIds, correct, total: all.length,
    accuracy: all.length ? correct / all.length : 0,
    games: results.map((r) => ({
      gameId: r.gameId, score: r.score,
      accuracy: r.itemResults.length ? r.itemResults.filter((i) => i.correct).length / r.itemResults.length : 0,
    })),
    durationMs: extras.endedAt.getTime() - extras.startedAt.getTime(),
  };
}
