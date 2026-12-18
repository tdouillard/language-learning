import { learningConfig } from "./config";
import type { CardState, LearningConfig } from "./types";

/** Share (0..1) of lesson items whose stability reaches the configured threshold. */
export function lessonMastery(
  itemIds: readonly string[],
  states: Record<string, CardState>,
  cfg: LearningConfig = learningConfig,
): number {
  if (itemIds.length === 0) return 0;
  const mastered = itemIds.filter((id) => (states[id]?.stability ?? 0) >= cfg.mastery.stabilityDays);
  return mastered.length / itemIds.length;
}

export function isLessonMastered(mastery: number, cfg: LearningConfig = learningConfig): boolean {
  return mastery >= cfg.mastery.unlockThreshold;
}

export interface LessonRef {
  id: string;
  /** Id of the lesson that must be mastered first; null = always unlocked. */
  after: string | null;
}

/** Unlocked lesson ids given each lesson's mastery (missing = 0). */
export function unlockedLessons(
  lessons: readonly LessonRef[],
  masteryById: Record<string, number>,
  cfg: LearningConfig = learningConfig,
): string[] {
  return lessons
    .filter((l) => l.after === null || isLessonMastered(masteryById[l.after] ?? 0, cfg))
    .map((l) => l.id);
}

/** First unlocked lesson that is not yet mastered, or null when all are done. */
export function currentLesson(
  lessons: readonly LessonRef[],
  masteryById: Record<string, number>,
  cfg: LearningConfig = learningConfig,
): string | null {
  const open = new Set(unlockedLessons(lessons, masteryById, cfg));
  const next = lessons.find((l) => open.has(l.id) && !isLessonMastered(masteryById[l.id] ?? 0, cfg));
  return next ? next.id : null;
}
