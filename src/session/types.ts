import type { GameItem, GameMeta, GameResult } from "../games/types";
import type { LearnItem } from "../learning/learn";
import type { AdminFlags, GamePrefs } from "../learning/recommender";
import type { CardState, ItemResult } from "../learning/types";

export interface Course { target: string; source: string }
export const courseKey = (c: Course): string => `${c.target}-${c.source}`;

export interface PlannedGame { meta: GameMeta; items: GameItem[] }

/** What the Learn step recorded: concept ids of the word cards reached, and one result per check card answered. */
export interface LearnOutcome { shown: string[]; checks: ItemResult[] }
export const noLearn: LearnOutcome = { shown: [], checks: [] };

export interface SessionPlan {
  lessonId: string | null;
  /** Concept ids picked by the scheduler (due reviews + new words), in play order. */
  plannedIds: string[];
  newIds: string[];
  games: PlannedGame[];
  mode: "recommended" | "free";
  /** Teaching cards of the active lesson, shown before the games (recommended sessions only). Empty = skip. */
  learn?: LearnItem[];
}

export interface SessionSummary {
  xp: number;
  newWords: number;
  /** Concept ids seen for the first time and answered correctly. */
  newWordIds: string[];
  accuracy: number; // 0..1
  correct: number;
  total: number;
  games: { gameId: string; score: number; accuracy: number }[];
  durationMs: number;
}

/** What the store persists once at session end (batched, to respect the free-tier payload budget). */
export interface SessionRecord {
  startedAt: string;
  endedAt: string;
  mode: SessionPlan["mode"];
  lessonId: string | null;
  summary: SessionSummary;
  results: GameResult[];
  /** Only the cards touched this session. */
  updatedStates: Record<string, CardState>;
}

/** Persistence is injected; the Supabase-backed implementation lives in the data layer. */
export interface SessionStore {
  loadStates(course: Course): Promise<Record<string, CardState>>;
  /** Most recent game ids, oldest first. */
  loadRecentGames(course: Course): Promise<string[]>;
  saveSession(course: Course, record: SessionRecord): Promise<void>;
}

export interface SessionPrefs {
  game: GamePrefs;
  admin?: AdminFlags;
  /** 3..5; defaults to config. */
  gameCount?: number;
}
