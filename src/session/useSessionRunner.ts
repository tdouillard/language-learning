import { useCallback, useMemo, useReducer, useRef } from "react";
import type { Concept, LanguageBundle } from "../content/types";
import type { GameMeta, GameResult } from "../games/types";
import { finalizeSession, initialRunnerState, isLastGame, runnerReducer, withoutSeenLearn } from "./machine";
import { planFreePlay, planSession, wordIdsOf } from "./plan";
import type { PlanInput } from "./plan";
import type { Course, LearnOutcome, SessionPrefs, SessionStore } from "./types";

export interface RunnerOptions {
  course: Course;
  target: LanguageBundle | null;
  source: LanguageBundle | null;
  concepts: readonly Concept[];
  store: SessionStore;
  prefs: SessionPrefs;
  weakness?: Record<string, number>;
  games?: readonly GameMeta[];
  isPlayable?: (id: string) => boolean;
  now?: () => Date;
  seed?: () => number;
  /** True when the learner has already been taught this lesson (its Learn cards are then skipped). */
  learnSeen?: (lessonId: string) => boolean;
  /** UI language, for dialogue question prompts in generated games. */
  lang?: string;
}

/** React wrapper around the pure session machine; persistence goes through the injected store. */
export function useSessionRunner(o: RunnerOptions) {
  const [state, dispatch] = useReducer(runnerReducer, initialRunnerState);
  const statesRef = useRef<Record<string, import("../learning/types").CardState>>({});
  const optsRef = useRef(o);
  optsRef.current = o;
  const saveError = useRef<string | null>(null);

  const begin = useCallback(async (gameId?: string) => {
    const cur = optsRef.current;
    if (!cur.target || !cur.source) return;
    dispatch({ type: "loading" });
    try {
      const [states, recent] = await Promise.all([cur.store.loadStates(cur.course), cur.store.loadRecentGames(cur.course)]);
      statesRef.current = states;
      const input: PlanInput = {
        target: cur.target, source: cur.source, concepts: cur.concepts, states, recentGameIds: recent, prefs: cur.prefs,
        now: (cur.now ?? (() => new Date()))(), seed: (cur.seed ?? Date.now)(), weakness: cur.weakness, games: cur.games, isPlayable: cur.isPlayable,
        lang: cur.lang,
      };
      const plan = gameId ? planFreePlay(input, gameId) : withoutSeenLearn(planSession(input), cur.learnSeen);
      if (!plan) dispatch({ type: "fail", message: "no-items" });
      else dispatch({ type: "planned", plan, now: input.now });
    } catch (e) {
      dispatch({ type: "fail", message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  const play = useCallback(() => dispatch({ type: "play" }), []);
  const learnDone = useCallback((outcome: LearnOutcome) => dispatch({ type: "learnDone", outcome }), []);
  const gameDone = useCallback((result: GameResult) => dispatch({ type: "gameDone", result }), []);

  /** Move on from a game result; after the last game, finalize, persist and show the summary. */
  const next = useCallback(async () => {
    if (!state.plan || !state.startedAt) return;
    if (!isLastGame(state)) return dispatch({ type: "next" });
    const cur = optsRef.current;
    const words = cur.target ? wordIdsOf(cur.target) : new Set<string>();
    const record = finalizeSession(statesRef.current, state.plan, state.results, state.startedAt, (cur.now ?? (() => new Date()))(), state.learn, words);
    saveError.current = null;
    try {
      await cur.store.saveSession(cur.course, record);
    } catch (e) {
      saveError.current = e instanceof Error ? e.message : String(e);
    }
    dispatch({ type: "summary", summary: record.summary });
  }, [state]);

  const reset = useCallback(() => dispatch({ type: "reset" }), []);
  const game = useMemo(() => state.plan?.games[state.index] ?? null, [state.plan, state.index]);

  return { state, game, begin, play, learnDone, gameDone, next, reset, saveError: saveError.current, isLast: isLastGame(state) };
}
