/* SessionStore (what the Play page persists through) on top of the data layer: reads go through the query cache,
   the write goes through the offline-aware `useSaveSession` mutation. */
import type { QueryClient } from "@tanstack/react-query";
import type { CardState } from "../learning/types";
import type { Course as PlayCourse, SessionRecord, SessionStore } from "../session/types";
import type { Course, ItemState } from "../services/schemas";
import type { Repo } from "../services/repo";
import { keys } from "../state";
import type { FinishedSession } from "../state";

/** How many recent game ids the recommender looks at. */
export const RECENT_GAMES_LIMIT = 20;

export const toCardState = (s: ItemState): CardState => ({
  due: s.due, stability: s.stability, difficulty: s.difficulty, elapsed_days: s.elapsed_days,
  scheduled_days: s.scheduled_days, reps: s.reps, lapses: s.lapses, state: s.state, last_review: s.last_review,
});

export function findCourse(courses: readonly Course[], c: PlayCourse): Course | undefined {
  return courses.find((x) => x.target_lang === c.target && x.source_lang === c.source);
}

/** Play's session record -> the data layer's finished session (the course's database id is added here). */
export function toFinishedSession(courseId: string, r: SessionRecord): FinishedSession {
  const accuracyOf = (gameId: string) => r.summary.games.find((g) => g.gameId === gameId)?.accuracy ?? 0;
  return {
    courseId,
    mode: r.mode === "free" ? "manual" : "recommended",
    startedAt: new Date(r.startedAt),
    xp: Math.round(r.summary.xp),
    games: r.results.map((g) => ({
      game_id: g.gameId, score: Math.round(g.score), accuracy: accuracyOf(g.gameId),
      duration_ms: Math.round(g.durationMs), item_results: g.itemResults,
    })),
    itemStates: Object.entries(r.updatedStates).map(([item_id, s]) => ({ ...s, item_id, course_id: courseId })),
  };
}

export interface StoreDeps {
  repo: Repo;
  qc: QueryClient;
  userId: string;
  /** The user's current courses (read at call time, so the store identity does not change when they do). */
  courses: () => readonly Course[];
  save: (s: FinishedSession) => Promise<unknown>;
}

export function createDataSessionStore({ repo, qc, userId, courses, save }: StoreDeps): SessionStore {
  return {
    async loadStates(c) {
      const row = findCourse(courses(), c);
      if (!row) return {};
      const states = await qc.fetchQuery({
        queryKey: keys.itemStates(userId, row.id), queryFn: () => repo.loadItemStates(row.id), staleTime: 0,
      });
      return Object.fromEntries(states.map((s) => [s.item_id, toCardState(s)]));
    },
    async loadRecentGames() {
      const rows = await qc.fetchQuery({ queryKey: keys.gameResults(userId), queryFn: () => repo.listGameResults(), staleTime: 0 });
      return rows.slice(0, RECENT_GAMES_LIMIT).reverse().map((r) => r.game_id); // newest first -> oldest first
    },
    async saveSession(c, record) {
      const row = findCourse(courses(), c);
      if (!row) throw new Error("course-not-found");
      await save(toFinishedSession(row.id, record));
    },
  };
}
