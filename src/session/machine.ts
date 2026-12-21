import type { GameResult } from "../games/types";
import type { CardState } from "../learning/types";
import { applyLearn, applyResults, summarize } from "./results";
import { noLearn } from "./types";
import type { LearnOutcome, SessionPlan, SessionRecord, SessionSummary } from "./types";

/** idle -> loading -> [learn (lesson words and rules)] -> intro (how to play) -> playing -> result -> intro ... -> summary */
export type Phase = "idle" | "loading" | "learn" | "intro" | "playing" | "result" | "summary" | "empty" | "error";

export interface RunnerState {
  phase: Phase;
  plan: SessionPlan | null;
  /** Index of the game being introduced / played / just finished. */
  index: number;
  results: GameResult[];
  /** What the Learn step recorded; empty when it was skipped or never shown. */
  learn: LearnOutcome;
  startedAt: Date | null;
  summary: SessionSummary | null;
  error: string | null;
}

export const initialRunnerState: RunnerState = {
  phase: "idle", plan: null, index: 0, results: [], learn: noLearn, startedAt: null, summary: null, error: null,
};

const hasLearn = (plan: SessionPlan): boolean => (plan.learn?.length ?? 0) > 0;

/** Pure: a plan whose lesson the learner has already been taught starts straight at the games. */
export const withoutSeenLearn = (plan: SessionPlan, seen: ((lessonId: string) => boolean) | undefined): SessionPlan =>
  plan.lessonId !== null && seen?.(plan.lessonId) ? { ...plan, learn: [] } : plan;

export type RunnerAction =
  | { type: "loading" }
  | { type: "planned"; plan: SessionPlan; now: Date }
  | { type: "learnDone"; outcome: LearnOutcome }
  | { type: "play" }
  | { type: "gameDone"; result: GameResult }
  | { type: "next" }
  | { type: "summary"; summary: SessionSummary }
  | { type: "fail"; message: string }
  | { type: "reset" };

export function runnerReducer(s: RunnerState, a: RunnerAction): RunnerState {
  switch (a.type) {
    case "loading": return { ...initialRunnerState, phase: "loading" };
    case "planned": {
      if (a.plan.games.length === 0) return { ...initialRunnerState, phase: "empty", plan: a.plan };
      const phase: Phase = hasLearn(a.plan) ? "learn" : "intro";
      return { ...initialRunnerState, phase, plan: a.plan, startedAt: a.now };
    }
    case "learnDone": return s.phase === "learn" ? { ...s, phase: "intro", learn: a.outcome } : s;
    case "play": return s.phase === "intro" ? { ...s, phase: "playing" } : s;
    case "gameDone": return s.phase === "playing" ? { ...s, phase: "result", results: [...s.results, a.result] } : s;
    case "next": {
      if (s.phase !== "result" || !s.plan) return s;
      return s.index + 1 < s.plan.games.length ? { ...s, phase: "intro", index: s.index + 1 } : s;
    }
    case "summary": return { ...s, phase: "summary", summary: a.summary };
    case "fail": return { ...s, phase: "error", error: a.message };
    case "reset": return initialRunnerState;
  }
}

export const isLastGame = (s: RunnerState): boolean => !!s.plan && s.index + 1 >= s.plan.games.length;

/**
 * Pure end-of-session step: FSRS updates for touched cards, summary and the record the store persists.
 * The Learn step comes first in time, so its updates are applied before the games' (which see them).
 * `words` are the target language's word ids: only those count as new words in the summary.
 */
export function finalizeSession(
  states: Record<string, CardState>,
  plan: SessionPlan,
  results: readonly GameResult[],
  startedAt: Date,
  endedAt: Date,
  learn: LearnOutcome = noLearn,
  words: ReadonlySet<string> = new Set(),
): SessionRecord {
  const learned = applyLearn(states, learn, endedAt);
  const updatedStates = { ...learned, ...applyResults({ ...states, ...learned }, results, endedAt) };
  const summary = summarize(states, results, { startedAt, endedAt, learn, words });
  return {
    startedAt: startedAt.toISOString(), endedAt: endedAt.toISOString(), mode: plan.mode, lessonId: plan.lessonId,
    summary, results: [...results], updatedStates,
  };
}
