/* `Repo` over PostgREST (the Hub kit's `SupabaseClient.rest`), in the `learnings` schema. Rows are validated with zod
   on the way in. user_id is never sent: the column default is auth.uid() and RLS pins every row to the caller. */
import type { z } from "zod";
import type { FlagMeta, Repo } from "./repo";
import {
  achievementRow, communityStatsSchema, courseRow, customItemRow, gameResultRow, itemStateRow, lessonProgressRow,
  profileRow, sessionRow, testResultRow, type ItemStateInput,
} from "./schemas";
import { FLAG_KEYS, type FlagKey, parsePrefs, resolveFlags, validateFlag } from "./settings";

/** The part of the kit's `SupabaseClient` this layer needs. */
export interface RestClient {
  rest(path: string, init?: { method?: string; headers?: Record<string, string>; body?: unknown; schema?: string | null }): Promise<unknown>;
}

const MERGE = "resolution=merge-duplicates,return=representation";
const IGNORE = "resolution=ignore-duplicates,return=representation";
const enc = encodeURIComponent;

export function createSupabaseRepo(client: RestClient): Repo {
  const get = <T extends z.ZodType>(schema: T, path: string): Promise<z.infer<T>[]> =>
    client.rest(path).then((rows) => schema.array().parse(rows ?? []));

  const write = async <T extends z.ZodType>(
    schema: T, path: string, method: string, body: unknown, prefer: string,
  ): Promise<z.infer<T>[]> => {
    const rows = await client.rest(path, { method, body, headers: { Prefer: prefer } });
    return schema.array().parse(rows ?? []);
  };

  const one = <R>(rows: R[], what: string): R => {
    const row = rows[0];
    if (row === undefined) throw new Error(`${what}: no row returned`);
    return row;
  };

  return {
    async getProfile() {
      return (await get(profileRow, "/learnings_profiles?select=*&limit=1"))[0] ?? null;
    },
    async upsertProfile(input) {
      const rows = await write(profileRow, "/learnings_profiles?on_conflict=user_id", "POST", input, MERGE);
      return one(rows, "profile");
    },

    listCourses: () => get(courseRow, "/learnings_courses?select=*&order=started_at.asc"),
    async addCourse(input) {
      const body = { ...input, active: true };
      const rows = await write(courseRow, "/learnings_courses?on_conflict=user_id,target_lang,source_lang", "POST", body, MERGE);
      return one(rows, "course");
    },
    async archiveCourse(id) {
      await client.rest(`/learnings_courses?id=eq.${enc(id)}`, { method: "PATCH", body: { active: false } });
    },
    async setCurrentLesson(courseId, lessonId) {
      await client.rest(`/learnings_courses?id=eq.${enc(courseId)}`, { method: "PATCH", body: { current_lesson: lessonId } });
    },

    loadItemStates: (courseId) => get(itemStateRow, `/learnings_item_states?select=*&course_id=eq.${enc(courseId)}`),
    async upsertItemStates(courseId, items: ItemStateInput[]) {
      if (!items.length) return;
      const body = items.map((i) => ({ ...i, course_id: courseId }));
      await client.rest("/learnings_item_states?on_conflict=user_id,course_id,item_id", {
        method: "POST", body, headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      });
    },

    async saveSession(record) {
      const { games, ...session } = record;
      await client.rest("/learnings_sessions?on_conflict=id", {
        method: "POST", body: session, headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      });
      if (!games.length) return;
      const body = games.map((g) => ({ ...g, session_id: record.id }));
      await client.rest("/learnings_game_results?on_conflict=id", {
        method: "POST", body, headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      });
    },
    listSessions(courseId, limit = 50) {
      const filter = courseId ? `&course_id=eq.${enc(courseId)}` : "";
      return get(sessionRow, `/learnings_sessions?select=*${filter}&order=started_at.desc&limit=${limit}`);
    },
    listGameResults: (limit = 500) => get(gameResultRow, `/learnings_game_results?select=*&order=created_at.desc&limit=${limit}`),

    listLessonProgress: (courseId) => get(lessonProgressRow, `/learnings_lesson_progress?select=*&course_id=eq.${enc(courseId)}`),
    async upsertLessonProgress(courseId, row) {
      await client.rest("/learnings_lesson_progress?on_conflict=user_id,course_id,lesson_id", {
        method: "POST", body: { ...row, course_id: courseId }, headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      });
    },

    listAchievements: () => get(achievementRow, "/learnings_achievements?select=*&order=unlocked_at.desc"),
    async unlockAchievement(achievementId, courseId) {
      // The unique index is on an expression, so no on_conflict target: a plain ON CONFLICT DO NOTHING.
      const rows = await write(
        achievementRow, "/learnings_achievements", "POST", { achievement_id: achievementId, course_id: courseId }, IGNORE,
      );
      return rows.length > 0;
    },

    async insertTestResult(input) {
      return one(await write(testResultRow, "/learnings_test_results", "POST", input, "return=representation"), "test result");
    },
    listTestResults: (courseId) =>
      get(testResultRow, `/learnings_test_results?select=*&course_id=eq.${enc(courseId)}&order=taken_at.desc`),

    async addCustomItem(input) {
      return one(await write(customItemRow, "/learnings_custom_items", "POST", input, "return=representation"), "custom item");
    },
    listCustomItems: (courseId) => get(customItemRow, `/learnings_custom_items?select=*&course_id=eq.${enc(courseId)}`),

    async getSettings() {
      const rows = (await client.rest("/learnings_user_settings?select=prefs&limit=1")) as { prefs?: unknown }[] | null;
      return parsePrefs(rows?.[0]?.prefs);
    },
    async saveSettings(prefs) {
      await client.rest("/learnings_user_settings?on_conflict=user_id", {
        method: "POST",
        body: { prefs, updated_at: new Date().toISOString() },
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      });
    },

    async getFlags() {
      const rows = (await client.rest("/learnings_app_flags?select=key,value")) as { key: string; value: unknown }[] | null;
      return resolveFlags(Object.fromEntries((rows ?? []).map((r) => [r.key, r.value])));
    },
    async getFlagMeta() {
      const rows = (await client.rest("/learnings_app_flags?select=key,updated_by,updated_at")) as
        { key: string; updated_by?: string | null; updated_at?: string | null }[] | null;
      const meta: FlagMeta = {};
      for (const r of rows ?? []) {
        if ((FLAG_KEYS as readonly string[]).includes(r.key) && r.updated_at) {
          meta[r.key as FlagKey] = { updated_by: r.updated_by ?? null, updated_at: r.updated_at };
        }
      }
      return meta;
    },
    async setFlag(key, value) {
      if (!FLAG_KEYS.includes(key)) throw new Error(`unknown flag: ${key}`);
      const checked = validateFlag(key, value);
      await client.rest("/learnings_app_flags?on_conflict=key", {
        method: "POST",
        body: { key, value: checked, updated_at: new Date().toISOString() },
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      });
    },

    async communityStats() {
      const data = await client.rest("/rpc/learnings_community_stats", { method: "POST", body: {} });
      return communityStatsSchema.parse(data);
    },
  };
}
