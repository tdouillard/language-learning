/* zod schemas of the rows in the `learnings` schema (see supabase/schema.sql). Every row read from the API goes through
   one of these; the `New*` inputs are what the app sends (the database fills user_id, ids and defaults). */
import { z } from "zod";

const text = z.string();
const num = z.coerce.number(); // PostgREST returns `numeric` columns as numbers or strings
const iso = z.string();

export const profileRow = z.object({
  user_id: text,
  display_name: text,
  ui_lang: text,
  dashboard_opt_in: z.boolean(),
  created_at: iso,
});
export type Profile = z.infer<typeof profileRow>;
export interface ProfileInput { display_name?: string; ui_lang?: string; dashboard_opt_in?: boolean }

export const courseRow = z.object({
  id: text,
  user_id: text,
  target_lang: text,
  source_lang: text,
  current_lesson: text.nullable(),
  started_at: iso,
  active: z.boolean(),
});
export type Course = z.infer<typeof courseRow>;
export interface NewCourse { target_lang: string; source_lang: string; current_lesson?: string | null }

export const itemStateRow = z.object({
  course_id: text,
  item_id: text,
  due: iso,
  stability: z.number(),
  difficulty: z.number(),
  elapsed_days: z.number().int(),
  scheduled_days: z.number().int(),
  learning_steps: z.number().int().default(0),
  reps: z.number().int(),
  lapses: z.number().int(),
  state: z.number().int().min(0).max(3),
  last_review: iso.nullable(),
});
export type ItemState = z.infer<typeof itemStateRow>;
/** What callers pass: the `CardState` of the learning core plus the ids (learning_steps optional). */
export type ItemStateInput = Omit<ItemState, "learning_steps"> & { learning_steps?: number };

export const SESSION_MODES = ["recommended", "manual", "test"] as const;
export const sessionRow = z.object({
  id: text,
  course_id: text,
  started_at: iso,
  ended_at: iso.nullable(),
  xp: z.number().int(),
  mode: z.enum(SESSION_MODES),
});
export type SessionRow = z.infer<typeof sessionRow>;

export const itemResultJson = z.object({ itemId: text, correct: z.boolean(), ms: z.number() });
export const gameResultRow = z.object({
  id: text,
  session_id: text,
  game_id: text,
  score: z.number().int(),
  accuracy: num,
  duration_ms: z.number().int(),
  item_results: z.array(itemResultJson),
  created_at: iso,
});
export type GameResultRow = z.infer<typeof gameResultRow>;
export type NewGameResult = Pick<GameResultRow, "game_id" | "score" | "accuracy" | "duration_ms" | "item_results">;

/** One finished session with its game results: written together, queued together when offline. */
export interface SessionRecord {
  /** Client-generated uuid so a retried write is idempotent. */
  id: string;
  course_id: string;
  started_at: string;
  ended_at: string;
  xp: number;
  mode: (typeof SESSION_MODES)[number];
  games: (NewGameResult & { id: string })[];
}

export const lessonProgressRow = z.object({
  course_id: text,
  lesson_id: text,
  mastery: num,
  completed_at: iso.nullable(),
});
export type LessonProgress = z.infer<typeof lessonProgressRow>;

export const achievementRow = z.object({
  id: text,
  achievement_id: text,
  course_id: text.nullable(),
  unlocked_at: iso,
});
export type AchievementRow = z.infer<typeof achievementRow>;

export const testResultRow = z.object({
  id: text,
  course_id: text,
  taken_at: iso,
  scores: z.record(z.string(), z.number()),
  cefr: text,
  focus: z.array(z.unknown()),
});
export type TestResultRow = z.infer<typeof testResultRow>;
export type NewTestResult = Pick<TestResultRow, "course_id" | "scores" | "cefr" | "focus">;

export const customItemRow = z.object({
  id: text,
  course_id: text,
  lemma: text,
  translation: text,
  data: z.record(z.string(), z.unknown()),
  created_at: iso,
});
export type CustomItem = z.infer<typeof customItemRow>;
export type NewCustomItem = Pick<CustomItem, "course_id" | "lemma"> & Partial<Pick<CustomItem, "translation" | "data">>;

export const communityStatsSchema = z.object({
  players: num,
  sessions_total: num,
  sessions_week: num,
  words_learned_week: num,
  languages: z.array(z.object({ lang: text, learners: num })),
  cards: z.array(
    z.object({
      display_name: text,
      languages: z.array(text),
      words_learned: num,
      recent_achievements: z.array(text),
    }),
  ),
});
export type CommunityStats = z.infer<typeof communityStatsSchema>;
