import type { GameResult } from "../games/types";
import type { CardState } from "../learning/types";
import { applyResults, summarize } from "./results";
import type { SessionPlan, SessionRecord, SessionSummary } from "./types";

/** idle -> loading -> intro (how to play) -> playing -> result -> intro ... -> summary */
export type Phase = "idle" | "loading" | "intro" | "playing" | "result" | "summary" | "empty" | "error";

export interface RunnerState {
  phase: Phase;
  plan: SessionPlan | null;
  /** Index of the game being introduced / played / just finished. */
  index: number;
  results: GameResult[];
  startedAt: Date | null;
  summary: SessionSummary | null;
  error: string | null;
}

export const initialRunnerState: RunnerState = { phase: "idle", plan: null, index: 0, results: [], startedAt: null, summary: null, error: null };

export type RunnerAction =
  | { type: "loading" }
  | { type: "planned"; plan: SessionPlan; now: Date }
  | { type: "play" }
  | { type: "gameDone"; result: GameResult }
  | { type: "next" }
  | { type: "summary"; summary: SessionSummary }
  | { type: "fail"; message: string }
  | { type: "reset" };

export function runnerReducer(s: RunnerState, a: RunnerAction): RunnerState {
  switch (a.type) {
    case "loading": return { ...initialRunnerState, phase: "loading" };
    case "planned":
      return a.plan.games.length === 0
        ? { ...initialRunnerState, phase: "empty", plan: a.plan }
        : { ...initialRunnerState, phase: "intro", plan: a.plan, startedAt: a.now };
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

/** Pure end-of-session step: FSRS updates for touched cards, summary and the record the store persists. */
export function finalizeSession(
  states: Record<string, CardState>,
  plan: SessionPlan,
  results: readonly GameResult[],
  startedAt: Date,
  endedAt: Date,
): SessionRecord {
  const updatedStates = applyResults(states, results, endedAt);
  const summary = summarize(states, results, { startedAt, endedAt });
  return {
    startedAt: startedAt.toISOString(), endedAt: endedAt.toISOString(), mode: plan.mode, lessonId: plan.lessonId,
    summary, results: [...results], updatedStates,
  };
}
