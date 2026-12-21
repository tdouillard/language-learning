/* DEV ONLY (LEARNINGS_DEMO_MARKER_7f3a): an in-memory repo with one course, a few cards, settings, a session and a couple of
   achievements, built from the real content index. `course` / `lesson` (from the URL) pick the course and seed every lesson
   before `lesson` on its unlock chain as mastered, so that `lesson` is the current one. Tuning lives in app.config.json. */
import type { Concept } from "../../content/types";
import { learningConfig } from "../../learning/config";
import { newCardState } from "../../learning/fsrs";
import { lessonsOf } from "../../session/plan";
import { createMemoryRepo, type MemoryRepo } from "../../services";
import { contentLoader } from "../useLanguages";
import config from "../app.config.json";
import { planMastery, resolveCourse } from "./lessons";
import type { CourseCodes } from "./params";

export const SEED_MARKER = "LEARNINGS_DEMO_MARKER_7f3a:seed";
const DEMO = config.demo;

export interface DemoRequest {
  /** Raw `<target>-<source>` from the URL, or null for the default course. */
  course: string | null;
  /** Lesson id from the URL, or null for the default seed. */
  lesson: string | null;
}

export const NO_REQUEST: DemoRequest = { course: null, lesson: null };

type CardRow = ReturnType<typeof newCardState> & { item_id: string; course_id: string };

export async function seedDemoRepo(request: DemoRequest = NO_REQUEST): Promise<MemoryRepo> {
  const { userId, displayName } = DEMO;
  const repo = createMemoryRepo(userId);
  await repo.upsertProfile({ display_name: displayName, ui_lang: "en", dashboard_opt_in: true });
  const [index, concepts, achievements] = await Promise.all([contentLoader.index(), contentLoader.concepts(), contentLoader.achievements()]);
  const codes = resolveCourse(request.course, index.languages.map((l) => l.code), DEMO.defaultCourse);
  const course = await repo.addCourse({ target_lang: codes.target, source_lang: codes.source });

  const now = Date.now();
  const mastered = request.lesson ? await masteredCards(request.lesson, codes, course.id, concepts, now) : null;
  const cards = mastered ?? defaultCards(concepts, course.id, now);
  await repo.upsertItemStates(course.id, cards);
  await repo.saveSettings({ ...(await repo.getSettings()), uiLang: "en" });
  for (const a of achievements.slice(0, DEMO.achievements)) await repo.unlockAchievement(a.id, null);
  await repo.saveSession({
    id: "demo-session-1", course_id: course.id, mode: "recommended", xp: 120,
    started_at: new Date(now - DEMO.dayMs).toISOString(), ended_at: new Date(now - DEMO.dayMs + 5 * 60_000).toISOString(),
    games: [{
      id: "demo-result-1", game_id: "order-up", score: 80, accuracy: 0.8, duration_ms: 90_000,
      item_results: cards.slice(0, 3).map((c, i) => ({ itemId: c.item_id, correct: i !== 2, ms: 1500 })),
    }],
  });
  return repo;
}

/** The default seed: the first concepts, reviewed on successive days. */
function defaultCards(concepts: readonly Concept[], courseId: string, now: number): CardRow[] {
  return concepts.slice(0, DEMO.cards).map((c, i) => {
    const last = new Date(now - i * DEMO.dayMs);
    return {
      ...newCardState(last), item_id: c.id, course_id: courseId,
      state: DEMO.reviewState, reps: DEMO.defaultReps + i, stability: DEMO.defaultStability + i, last_review: last.toISOString(),
    };
  });
}

/** Cards that make every lesson before `lessonId` mastered. Null (default seed) when the lesson is unknown. */
async function masteredCards(
  lessonId: string, codes: CourseCodes, courseId: string, concepts: readonly Concept[], now: number,
): Promise<CardRow[] | null> {
  const target = await contentLoader.language(codes.target);
  const plan = planMastery(lessonsOf(target, concepts), lessonId);
  if (!plan) {
    console.warn(`[demo] unknown lesson "${lessonId}" in ${codes.target}-${codes.source}; using the default seed`);
    return null;
  }
  if (plan.emptyLessons.length > 0) {
    console.warn(`[demo] lessons without concepts cannot be mastered: ${plan.emptyLessons.join(", ")}`);
  }
  // Stability never falls below the mastery threshold, whatever the tuning says.
  const stability = Math.max(DEMO.masteredStability, learningConfig.mastery.stabilityDays);
  const last = new Date(now - DEMO.masteredLastReviewDaysAgo * DEMO.dayMs);
  return plan.conceptIds.map((itemId) => ({
    ...newCardState(last), item_id: itemId, course_id: courseId,
    state: DEMO.reviewState, reps: DEMO.masteredReps, stability, last_review: last.toISOString(),
    due: new Date(last.getTime() + stability * DEMO.dayMs).toISOString(),
  }));
}
