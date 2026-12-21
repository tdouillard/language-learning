/* DEV ONLY (LEARNINGS_DEMO_MARKER_7f3a): pure helpers for the demo seed. Which lessons come before a lesson on its
   unlock chain, and which concepts must be seeded as mastered to reach it. */
import { parseCourse } from "./params";
import type { CourseCodes } from "./params";

/** The fields of a lesson the chain needs (structurally a `LessonInfo` from session/plan). */
export interface ChainLesson {
  id: string;
  /** Lesson that must be mastered first; null = the chain starts here. */
  after: string | null;
  conceptIds: readonly string[];
}

/**
 * Lesson ids before `lessonId` on its unlock chain, oldest first. Empty for the first lesson.
 * Null when the lesson is unknown or the chain is broken (an `after` that does not exist, or a loop).
 */
export function lessonsBefore(lessons: readonly ChainLesson[], lessonId: string): string[] | null {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const target = byId.get(lessonId);
  if (!target) return null;
  const chain: string[] = [];
  const seen = new Set<string>([lessonId]);
  let cursor = target.after;
  while (cursor !== null) {
    const prev = byId.get(cursor);
    if (!prev || seen.has(cursor)) return null;
    seen.add(cursor);
    chain.unshift(cursor);
    cursor = prev.after;
  }
  return chain;
}

export interface MasterPlan {
  /** Unique concept ids of every lesson before the target, to seed as mastered. */
  conceptIds: string[];
  /** Earlier lessons with no concepts: nothing can be seeded for them, so the unlock chain stays blocked. */
  emptyLessons: string[];
}

/** What to seed so that `lessonId` is unlocked and is the current lesson. Null when the lesson is unknown. */
export function planMastery(lessons: readonly ChainLesson[], lessonId: string): MasterPlan | null {
  const before = lessonsBefore(lessons, lessonId);
  if (!before) return null;
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const conceptIds = new Set<string>();
  const emptyLessons: string[] = [];
  for (const id of before) {
    const ids = byId.get(id)?.conceptIds ?? [];
    if (ids.length === 0) emptyLessons.push(id);
    ids.forEach((c) => conceptIds.add(c));
  }
  return { conceptIds: [...conceptIds], emptyLessons };
}

/**
 * The course asked for (`nl-en`) when both languages exist in the content; otherwise the fallback, with a warning.
 * A missing request (null) is the fallback, silently.
 */
export function resolveCourse(raw: string | null, codes: readonly string[], fallback: CourseCodes): CourseCodes {
  if (raw === null) return fallback;
  const requested = parseCourse(raw);
  if (requested && codes.includes(requested.target) && codes.includes(requested.source)) return requested;
  console.warn(`[demo] unknown course "${raw}" in the content; using ${fallback.target}-${fallback.source}`);
  return fallback;
}
