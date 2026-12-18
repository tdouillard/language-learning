/* The data layer's contract. `SupabaseRepo` talks to the `learnings` schema, `MemoryRepo` keeps everything in memory
   (tests and offline dev). Every method acts for the signed-in user; the database fills user_id. */
import type {
  AchievementRow, CommunityStats, Course, CustomItem, GameResultRow, ItemState, ItemStateInput, LessonProgress,
  NewCourse, NewCustomItem, NewTestResult, Profile, ProfileInput, SessionRecord, SessionRow, TestResultRow,
} from "./schemas";
import type { FlagKey, FlagValue, Flags, Prefs } from "./settings";

/** `app_flags.updated_by` (null once that user is deleted) and `updated_at` (ISO), per flag key. */
export type FlagMeta = Partial<Record<FlagKey, { updated_by: string | null; updated_at: string }>>;

export interface Repo {
  getProfile(): Promise<Profile | null>;
  upsertProfile(input: ProfileInput): Promise<Profile>;

  listCourses(): Promise<Course[]>;
  /** Adds the pair, or reactivates it when it exists (unique on target + source). */
  addCourse(input: NewCourse): Promise<Course>;
  archiveCourse(id: string): Promise<void>;
  setCurrentLesson(courseId: string, lessonId: string | null): Promise<void>;

  loadItemStates(courseId: string): Promise<ItemState[]>;
  /** Batch upsert, once per session end. */
  upsertItemStates(courseId: string, items: ItemStateInput[]): Promise<void>;

  /** Inserts the session and its game results; safe to repeat (same ids are ignored). */
  saveSession(record: SessionRecord): Promise<void>;
  listSessions(courseId?: string, limit?: number): Promise<SessionRow[]>;
  listGameResults(limit?: number): Promise<GameResultRow[]>;

  listLessonProgress(courseId: string): Promise<LessonProgress[]>;
  upsertLessonProgress(courseId: string, row: Omit<LessonProgress, "course_id">): Promise<void>;

  listAchievements(): Promise<AchievementRow[]>;
  /** True when newly unlocked, false when it was already. */
  unlockAchievement(achievementId: string, courseId: string | null): Promise<boolean>;

  insertTestResult(input: NewTestResult): Promise<TestResultRow>;
  listTestResults(courseId: string): Promise<TestResultRow[]>;

  addCustomItem(input: NewCustomItem): Promise<CustomItem>;
  listCustomItems(courseId: string): Promise<CustomItem[]>;

  getSettings(): Promise<Prefs>;
  saveSettings(prefs: Prefs): Promise<void>;

  getFlags(): Promise<Flags>;
  /** Who last changed each flag row and when (only rows that exist). */
  getFlagMeta(): Promise<FlagMeta>;
  /** Admin only (RLS). The value is validated before it is sent. */
  setFlag<K extends FlagKey>(key: K, value: FlagValue<K>): Promise<void>;

  communityStats(): Promise<CommunityStats>;
}
