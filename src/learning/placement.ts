/* Optional placement: after the first fluency test, lessons whose words are all below the measured CEFR level
   can be marked as mastered. "Mastered" = the words get a review state with stability at the mastery threshold,
   so lesson progress unlocks the next lesson but the words still come back for spaced review. Pure functions. */
import { learningConfig } from "./config";
import type { CardState, LearningConfig } from "./types";

export interface PlacementLesson { id: string; conceptIds: readonly string[] }

const DAY_MS = 86_400_000;

const rank = (cefr: string | undefined, cfg: LearningConfig): number => (cefr ? cfg.placement.cefrOrder.indexOf(cefr) : -1);

/** Lesson level = the highest CEFR among its words (words without a level count as the lowest). */
export function lessonLevel(lesson: PlacementLesson, conceptCefr: Record<string, string>, cfg: LearningConfig = learningConfig): number {
  return Math.max(0, ...lesson.conceptIds.map((id) => rank(conceptCefr[id], cfg)));
}

/** Lessons strictly below the measured level that still have words not yet mastered. */
export function lessonsBelowLevel(
  lessons: readonly PlacementLesson[],
  conceptCefr: Record<string, string>,
  measured: string,
  states: Record<string, CardState>,
  cfg: LearningConfig = learningConfig,
): PlacementLesson[] {
  const level = rank(measured, cfg);
  if (level <= 0) return [];
  return lessons.filter((l) =>
    l.conceptIds.length > 0 && lessonLevel(l, conceptCefr, cfg) < level &&
    l.conceptIds.some((id) => (states[id]?.stability ?? 0) < cfg.mastery.stabilityDays));
}

/** Card states that make the given words count as mastered; words already past the threshold are left alone. */
export function masteredStates(
  conceptIds: readonly string[], states: Record<string, CardState>, now: Date, cfg: LearningConfig = learningConfig,
): Record<string, CardState> {
  const days = cfg.mastery.stabilityDays;
  const out: Record<string, CardState> = {};
  for (const id of new Set(conceptIds)) {
    if ((states[id]?.stability ?? 0) >= days) continue;
    out[id] = {
      due: new Date(now.getTime() + days * DAY_MS).toISOString(), stability: days, difficulty: cfg.placement.difficulty,
      elapsed_days: 0, scheduled_days: days, reps: Math.max(cfg.placement.reps, states[id]?.reps ?? 0),
      lapses: states[id]?.lapses ?? 0, state: 2, last_review: now.toISOString(),
    };
  }
  return out;
}
