/* In-memory `Repo`: same behaviour as the database (unique course pair, idempotent session writes, flag defaults),
   for unit tests and for running the app without a backend. `fail` lets a test make the next calls throw. */
import type { FlagMeta, Repo } from "./repo";
import type {
  AchievementRow, Course, CustomItem, GameResultRow, ItemState, LessonProgress, Profile, SessionRow, TestResultRow,
} from "./schemas";
import { DEFAULT_PREFS, parsePrefs, resolveFlags, validateFlag, type Prefs } from "./settings";
import { newId } from "./ids";

export interface MemoryRepo extends Repo {
  /** Makes every call throw `error` while it returns a truthy value. */
  fail: (() => unknown) | null;
  calls: string[];
}

export function createMemoryRepo(userId = "user-1", now: () => Date = () => new Date()): MemoryRepo {
  let profile: Profile | null = null;
  const courses: Course[] = [];
  const states = new Map<string, ItemState>();
  const sessions: SessionRow[] = [];
  const results: GameResultRow[] = [];
  const lessons = new Map<string, LessonProgress>();
  const achievements: AchievementRow[] = [];
  const tests: TestResultRow[] = [];
  const customs: CustomItem[] = [];
  let prefs: Prefs = DEFAULT_PREFS;
  const flagRows: Record<string, unknown> = {};
  const flagMeta: FlagMeta = {};
  const iso = () => now().toISOString();

  const repo: MemoryRepo = {
    fail: null,
    calls: [],
  } as unknown as MemoryRepo;

  const api: Repo = {
    async getProfile() { return profile; },
    async upsertProfile(input) {
      profile = {
        user_id: userId, display_name: "", ui_lang: "en", dashboard_opt_in: false, created_at: iso(),
        ...profile, ...input,
      };
      return profile;
    },

    async listCourses() { return courses.map((c) => ({ ...c })); },
    async addCourse(input) {
      const existing = courses.find((c) => c.target_lang === input.target_lang && c.source_lang === input.source_lang);
      if (existing) {
        existing.active = true;
        if (input.current_lesson !== undefined) existing.current_lesson = input.current_lesson;
        return { ...existing };
      }
      const course: Course = {
        id: newId(), user_id: userId, current_lesson: null, started_at: iso(), active: true,
        target_lang: input.target_lang, source_lang: input.source_lang,
      };
      courses.push(course);
      return { ...course };
    },
    async archiveCourse(id) { const c = courses.find((x) => x.id === id); if (c) c.active = false; },
    async setCurrentLesson(courseId, lessonId) {
      const c = courses.find((x) => x.id === courseId);
      if (c) c.current_lesson = lessonId;
    },

    async loadItemStates(courseId) { return [...states.values()].filter((s) => s.course_id === courseId); },
    async upsertItemStates(courseId, items) {
      for (const i of items) states.set(`${courseId}/${i.item_id}`, { learning_steps: 0, ...i, course_id: courseId });
    },

    async saveSession(record) {
      if (!sessions.some((s) => s.id === record.id)) {
        const { games, ...row } = record;
        void games;
        sessions.push(row);
      }
      for (const g of record.games) {
        if (!results.some((r) => r.id === g.id)) results.push({ ...g, session_id: record.id, created_at: iso() });
      }
    },
    async listSessions(courseId, limit = 50) {
      return sessions
        .filter((s) => !courseId || s.course_id === courseId)
        .sort((a, b) => b.started_at.localeCompare(a.started_at))
        .slice(0, limit);
    },
    async listGameResults(limit = 500) { return [...results].reverse().slice(0, limit); },

    async listLessonProgress(courseId) { return [...lessons.values()].filter((l) => l.course_id === courseId); },
    async upsertLessonProgress(courseId, row) { lessons.set(`${courseId}/${row.lesson_id}`, { ...row, course_id: courseId }); },

    async listAchievements() { return [...achievements].reverse(); },
    async unlockAchievement(achievementId, courseId) {
      if (achievements.some((a) => a.achievement_id === achievementId && a.course_id === courseId)) return false;
      achievements.push({ id: newId(), achievement_id: achievementId, course_id: courseId, unlocked_at: iso() });
      return true;
    },

    async insertTestResult(input) {
      const row: TestResultRow = { id: newId(), taken_at: iso(), ...input };
      tests.push(row);
      return row;
    },
    async listTestResults(courseId) {
      return tests.filter((t) => t.course_id === courseId).sort((a, b) => b.taken_at.localeCompare(a.taken_at));
    },

    async addCustomItem(input) {
      const row: CustomItem = { id: newId(), translation: "", data: {}, created_at: iso(), ...input };
      customs.push(row);
      return row;
    },
    async listCustomItems(courseId) { return customs.filter((c) => c.course_id === courseId); },

    async getSettings() { return prefs; },
    async saveSettings(next) { prefs = parsePrefs(next); },

    async getFlags() { return resolveFlags(flagRows); },
    async getFlagMeta() { return structuredClone(flagMeta); },
    async setFlag(key, value) {
      flagRows[key] = validateFlag(key, value);
      flagMeta[key] = { updated_by: userId, updated_at: iso() };
    },

    async communityStats() {
      const mine = profile?.dashboard_opt_in ? profile : null;
      const week = now().getTime() - 7 * 24 * 3600 * 1000;
      return {
        players: profile ? 1 : 0,
        sessions_total: sessions.length,
        sessions_week: sessions.filter((s) => Date.parse(s.started_at) >= week).length,
        words_learned_week: 0,
        languages: [...new Set(courses.filter((c) => c.active).map((c) => c.target_lang))].sort()
          .map((lang) => ({ lang, learners: 1 })),
        cards: mine
          ? [{
              display_name: mine.display_name,
              languages: [...new Set(courses.filter((c) => c.active).map((c) => c.target_lang))],
              words_learned: [...states.values()].filter((s) => s.state === 2).length,
              recent_achievements: achievements.slice(-5).reverse().map((a) => a.achievement_id),
            }]
          : [],
      };
    },
  };

  // Wrap every method: record the call and honour `fail`.
  for (const [name, fn] of Object.entries(api) as [string, (...a: unknown[]) => Promise<unknown>][]) {
    (repo as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
      repo.calls.push(name);
      const error = repo.fail?.();
      if (error) throw error;
      return fn(...args);
    };
  }
  return repo;
}
