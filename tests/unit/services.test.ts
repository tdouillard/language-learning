import { describe, expect, it } from "vitest";
import {
  createMemoryRepo, createOutbox, createSupabaseRepo, persistSession, DEFAULT_FLAGS, DEFAULT_PREFS, isRetryable,
  parsePrefs, resolveFlags, type RestClient, type SessionSave,
} from "../../src/services";
import { pickActiveCourse } from "../../src/state/activeCourse";

class MemStore {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

const card = (item_id: string, course_id: string) => ({
  course_id, item_id, due: "2026-01-02T00:00:00Z", stability: 1, difficulty: 5, elapsed_days: 0,
  scheduled_days: 1, reps: 1, lapses: 0, state: 2, last_review: "2026-01-01T00:00:00Z",
});
const saveFor = (courseId: string, id = "s1"): SessionSave => ({
  record: {
    id, course_id: courseId, started_at: "2026-01-01T10:00:00Z", ended_at: "2026-01-01T10:05:00Z", xp: 40, mode: "recommended",
    games: [{ id: `${id}-g1`, game_id: "pixel-blaster", score: 10, accuracy: 0.8, duration_ms: 60000,
      item_results: [{ itemId: "a", correct: true, ms: 900 }] }],
  },
  itemStates: [card("a", courseId)],
});

describe("settings and flags", () => {
  it("fills defaults and repairs bad values", () => {
    expect(parsePrefs(undefined)).toEqual(DEFAULT_PREFS);
    expect(DEFAULT_PREFS.gameMode).toBe("recommended");
    const p = parsePrefs({ gameMode: "nope", audioVolume: 7, disabledThemes: ["kitchen"], extra: 1, uiLang: "nl" });
    expect(p.gameMode).toBe("recommended");
    expect(p.audioVolume).toBe(0.8);
    expect(p.disabledThemes).toEqual(["kitchen"]);
    expect(p.uiLang).toBe("nl");
    expect("extra" in p).toBe(false);
  });
  it("gives flag defaults when rows are missing or invalid", () => {
    expect(resolveFlags(null)).toEqual(DEFAULT_FLAGS);
    expect(DEFAULT_FLAGS.features).toEqual({ translator: true, test: true, dashboard: true, achievements: true });
    const f = resolveFlags({ features: { translator: false, test: "x" }, games: { "boss-typer": false }, themes: 5 });
    expect(f.features.translator).toBe(false);
    expect(f.features.test).toBe(true);
    expect(f.games["boss-typer"]).toBe(false);
    expect(f.themes).toEqual({});
  });
});

describe("memory repo", () => {
  it("keeps one course per pair and reactivates archived ones", async () => {
    const repo = createMemoryRepo();
    const a = await repo.addCourse({ target_lang: "de", source_lang: "en" });
    await repo.archiveCourse(a.id);
    expect((await repo.listCourses())[0]?.active).toBe(false);
    const b = await repo.addCourse({ target_lang: "de", source_lang: "en" });
    expect(b.id).toBe(a.id);
    expect(b.active).toBe(true);
    expect(await repo.listCourses()).toHaveLength(1);
  });
  it("upserts profile, cards and lesson progress; unlocks achievements once", async () => {
    const repo = createMemoryRepo();
    expect(await repo.getProfile()).toBeNull();
    await repo.upsertProfile({ display_name: "Ada" });
    const p = await repo.upsertProfile({ dashboard_opt_in: true });
    expect(p).toMatchObject({ display_name: "Ada", dashboard_opt_in: true });
    await repo.upsertItemStates("c1", [card("a", "c1")]);
    await repo.upsertItemStates("c1", [{ ...card("a", "c1"), reps: 2 }, card("b", "c1")]);
    const states = await repo.loadItemStates("c1");
    expect(states).toHaveLength(2);
    expect(states.find((s) => s.item_id === "a")?.reps).toBe(2);
    await repo.upsertLessonProgress("c1", { lesson_id: "l1", mastery: 0.5, completed_at: null });
    await repo.upsertLessonProgress("c1", { lesson_id: "l1", mastery: 0.9, completed_at: "2026-01-01T00:00:00Z" });
    expect(await repo.listLessonProgress("c1")).toEqual([
      { course_id: "c1", lesson_id: "l1", mastery: 0.9, completed_at: "2026-01-01T00:00:00Z" },
    ]);
    expect(await repo.unlockAchievement("first", null)).toBe(true);
    expect(await repo.unlockAchievement("first", null)).toBe(false);
  });
  it("saves sessions idempotently and validates flags", async () => {
    const repo = createMemoryRepo();
    const { record } = saveFor("c1");
    await repo.saveSession(record);
    await repo.saveSession(record);
    expect(await repo.listSessions("c1")).toHaveLength(1);
    expect(await repo.listGameResults()).toHaveLength(1);
    await repo.setFlag("features", { translator: false, test: true, dashboard: true, achievements: true });
    expect((await repo.getFlags()).features.translator).toBe(false);
    await expect(repo.setFlag("features", { translator: "no" } as never)).rejects.toThrow();
  });
  it("lists community cards only for opted-in profiles", async () => {
    const repo = createMemoryRepo();
    await repo.upsertProfile({ display_name: "Ada" });
    expect((await repo.communityStats()).cards).toEqual([]);
    await repo.upsertProfile({ dashboard_opt_in: true });
    expect((await repo.communityStats()).cards.map((c) => c.display_name)).toEqual(["Ada"]);
  });
});

describe("outbox", () => {
  it("sends at once when online and leaves nothing queued", async () => {
    const repo = createMemoryRepo();
    const outbox = createOutbox("u", new MemStore());
    const res = await persistSession(repo, outbox, saveFor("c1"));
    expect(res.synced).toBe(true);
    expect(outbox.pending()).toEqual([]);
    expect(await repo.loadItemStates("c1")).toHaveLength(1);
  });
  it("keeps a failed write, then retries it without duplicates", async () => {
    const repo = createMemoryRepo();
    const store = new MemStore();
    repo.fail = () => Object.assign(new Error("Network error"), { status: 0 });
    const res = await persistSession(repo, createOutbox("u", store), saveFor("c1"));
    expect(res.synced).toBe(false);
    // A "reload": a new outbox over the same storage.
    const later = createOutbox("u", store);
    expect(later.pending()).toHaveLength(2);
    repo.fail = null;
    expect(await later.flush(repo)).toBe(0);
    expect(await later.flush(repo)).toBe(0);
    expect(await repo.listSessions()).toHaveLength(1);
    expect(await repo.loadItemStates("c1")).toHaveLength(1);
  });
  it("drops writes the server refuses for good, keeps the ones behind them flowing", async () => {
    const repo = createMemoryRepo();
    const outbox = createOutbox("u", new MemStore());
    let n = 0;
    repo.fail = () => (n++ === 0 ? Object.assign(new Error("bad"), { status: 400 }) : null);
    outbox.enqueue({ kind: "session", record: saveFor("c1", "bad").record });
    outbox.enqueue({ kind: "session", record: saveFor("c1", "ok").record });
    expect(await outbox.flush(repo)).toBe(0);
    expect((await repo.listSessions()).map((s) => s.id)).toEqual(["ok"]);
  });
  it("classifies retryable errors", () => {
    expect(isRetryable({ status: 0 })).toBe(true);
    expect(isRetryable({ status: 503 })).toBe(true);
    expect(isRetryable({ status: 429 })).toBe(true);
    expect(isRetryable({ status: 403 })).toBe(false);
    expect(isRetryable(new Error("boom"))).toBe(true);
  });
});

describe("active course", () => {
  const mk = (id: string, active = true) => ({
    id, user_id: "u", target_lang: id, source_lang: "en", current_lesson: null, started_at: "", active,
  });
  it("prefers the stored course while active, else the first active", () => {
    const list = [mk("de"), mk("nl"), mk("fr", false)];
    expect(pickActiveCourse(list, "nl")?.id).toBe("nl");
    expect(pickActiveCourse(list, "fr")?.id).toBe("de");
    expect(pickActiveCourse(list, null)?.id).toBe("de");
    expect(pickActiveCourse([], "de")).toBeNull();
  });
});

describe("supabase repo (mocked client)", () => {
  function mock(responses: Record<string, unknown> = {}) {
    const calls: { path: string; init?: Parameters<RestClient["rest"]>[1] }[] = [];
    const client: RestClient = {
      async rest(path, init) {
        calls.push({ path, init });
        const hit = Object.keys(responses).find((k) => path.startsWith(k));
        return hit ? responses[hit] : [];
      },
    };
    return { client, calls };
  }
  const course = { id: "c1", user_id: "u", target_lang: "de", source_lang: "en", current_lesson: null, started_at: "t", active: true };

  it("upserts a course on the unique pair and validates the row", async () => {
    const { client, calls } = mock({ "/learnings_courses?on_conflict": [course] });
    const repo = createSupabaseRepo(client);
    expect((await repo.addCourse({ target_lang: "de", source_lang: "en" })).id).toBe("c1");
    expect(calls[0]?.path).toBe("/learnings_courses?on_conflict=user_id,target_lang,source_lang");
    expect(calls[0]?.init).toMatchObject({ method: "POST", body: { target_lang: "de", active: true } });
    const bad = createSupabaseRepo(mock({ "/learnings_courses?select": [{ id: 3 }] }).client);
    await expect(bad.listCourses()).rejects.toThrow();
  });
  it("sends session, results and cards as batched upserts without user_id", async () => {
    const { client, calls } = mock();
    const repo = createSupabaseRepo(client);
    const save = saveFor("c1");
    await repo.saveSession(save.record);
    await repo.upsertItemStates("c1", save.itemStates);
    expect(calls.map((c) => c.path)).toEqual([
      "/learnings_sessions?on_conflict=id", "/learnings_game_results?on_conflict=id", "/learnings_item_states?on_conflict=user_id,course_id,item_id",
    ]);
    expect(calls[1]?.init?.body).toMatchObject([{ session_id: "s1", game_id: "pixel-blaster" }]);
    expect(JSON.stringify(calls)).not.toContain("user_id\":");
  });
  it("reads prefs, flags and community stats", async () => {
    const stats = { players: 2, sessions_total: "5", sessions_week: 1, words_learned_week: 0, languages: [], cards: [] };
    const { client } = mock({
      "/learnings_user_settings": [{ prefs: { audioOn: false } }],
      "/learnings_app_flags": [{ key: "features", value: { translator: false } }],
      "/rpc/learnings_community_stats": stats,
    });
    const repo = createSupabaseRepo(client);
    expect((await repo.getSettings()).audioOn).toBe(false);
    expect((await repo.getFlags()).features.translator).toBe(false);
    expect((await repo.communityStats()).sessions_total).toBe(5);
  });
  it("reads who last changed each flag, ignoring unknown keys", async () => {
    const { client, calls } = mock({
      "/learnings_app_flags": [
        { key: "features", updated_by: "u1", updated_at: "2026-01-01T00:00:00Z" },
        { key: "games", updated_by: null, updated_at: "2026-01-02T00:00:00Z" },
        { key: "bogus", updated_by: "u2", updated_at: "2026-01-03T00:00:00Z" },
      ],
    });
    const meta = await createSupabaseRepo(client).getFlagMeta();
    expect(calls[0]?.path).toBe("/learnings_app_flags?select=key,updated_by,updated_at");
    expect(meta).toEqual({
      features: { updated_by: "u1", updated_at: "2026-01-01T00:00:00Z" },
      games: { updated_by: null, updated_at: "2026-01-02T00:00:00Z" },
    });
  });
  it("memory repo records the user and time of a flag change", async () => {
    const repo = createMemoryRepo("u9", () => new Date("2026-02-03T04:05:06Z"));
    expect(await repo.getFlagMeta()).toEqual({});
    await repo.setFlag("games", { "boss-typer": false });
    expect((await repo.getFlagMeta()).games).toEqual({ updated_by: "u9", updated_at: "2026-02-03T04:05:06.000Z" });
  });
  it("writes a validated flag and refuses an invalid one before sending", async () => {
    const { client, calls } = mock();
    const repo = createSupabaseRepo(client);
    await repo.setFlag("games", { "boss-typer": false });
    expect(calls[0]?.init?.body).toMatchObject({ key: "games", value: { "boss-typer": false } });
    await expect(repo.setFlag("games", { x: 1 } as never)).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });
  it("treats an already-unlocked achievement as not new", async () => {
    const repo = createSupabaseRepo(mock({ "/learnings_achievements": [] }).client);
    expect(await repo.unlockAchievement("first", null)).toBe(false);
  });
});
