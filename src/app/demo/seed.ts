/* DEV ONLY (LEARNINGS_DEMO_MARKER_7f3a): an in-memory repo with one de-from-en course, a few cards, settings,
   a session and a couple of achievements, built from the real content index. */
import { newCardState } from "../../learning/fsrs";
import { createMemoryRepo, type MemoryRepo } from "../../services";
import { contentLoader } from "../useLanguages";
import config from "../app.config.json";

export const SEED_MARKER = "LEARNINGS_DEMO_MARKER_7f3a:seed";
const CARDS = 6;
const ACHIEVEMENTS = 2;
const DAY_MS = 24 * 3600 * 1000;

export async function seedDemoRepo(): Promise<MemoryRepo> {
  const { userId, displayName } = config.demo;
  const repo = createMemoryRepo(userId);
  await repo.upsertProfile({ display_name: displayName, ui_lang: "en", dashboard_opt_in: true });
  const course = await repo.addCourse({ target_lang: "de", source_lang: "en" });
  const [concepts, achievements] = await Promise.all([contentLoader.concepts(), contentLoader.achievements()]);

  const now = Date.now();
  const cards = concepts.slice(0, CARDS).map((c, i) => ({
    ...newCardState(new Date(now - i * DAY_MS)), item_id: c.id, course_id: course.id,
    state: 2, reps: 2 + i, stability: 3 + i, last_review: new Date(now - i * DAY_MS).toISOString(),
  }));
  await repo.upsertItemStates(course.id, cards);
  await repo.saveSettings({ ...(await repo.getSettings()), uiLang: "en" });
  for (const a of achievements.slice(0, ACHIEVEMENTS)) await repo.unlockAchievement(a.id, null);
  await repo.saveSession({
    id: "demo-session-1", course_id: course.id, mode: "recommended", xp: 120,
    started_at: new Date(now - DAY_MS).toISOString(), ended_at: new Date(now - DAY_MS + 5 * 60_000).toISOString(),
    games: [{
      id: "demo-result-1", game_id: "order-up", score: 80, accuracy: 0.8, duration_ms: 90_000,
      item_results: cards.slice(0, 3).map((c, i) => ({ itemId: c.item_id, correct: i !== 2, ms: 1500 })),
    }],
  });
  return repo;
}
