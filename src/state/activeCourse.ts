/* The course the user is playing now: kept on this device, per user (another account on the same browser has its own). */
import type { Course } from "../services/schemas";

export const ACTIVE_COURSE_KEY_PREFIX = "learnings.activeCourse.";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function store(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readActiveCourseId(userId: string, s: Store | null = store()): string | null {
  try {
    return s?.getItem(ACTIVE_COURSE_KEY_PREFIX + userId) || null;
  } catch {
    return null;
  }
}

export function writeActiveCourseId(userId: string, courseId: string | null, s: Store | null = store()): void {
  try {
    if (courseId) s?.setItem(ACTIVE_COURSE_KEY_PREFIX + userId, courseId);
    else s?.removeItem(ACTIVE_COURSE_KEY_PREFIX + userId);
  } catch {
    /* storage blocked: the choice lasts until the page closes */
  }
}

/** The stored course when it is still active, else the first active one (oldest), else null. */
export function pickActiveCourse(courses: Course[], storedId: string | null): Course | null {
  const active = courses.filter((c) => c.active);
  return active.find((c) => c.id === storedId) ?? active[0] ?? null;
}
