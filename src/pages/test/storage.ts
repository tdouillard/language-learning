import type { TestRun } from "./flow";

const PREFIX = "learnings.fluency.";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const defaultStore = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

const isRun = (v: unknown): v is TestRun => {
  const r = v as TestRun | null;
  return !!r && typeof r.seed === "number" && Array.isArray(r.asked) && Array.isArray(r.exhausted)
    && !!r.fluency && typeof r.fluency.skills === "object" && Array.isArray(r.fluency.order);
};

/** A quit test is kept per course so it can be resumed (private mode / no storage: just no resume). */
export function saveRun(courseId: string, run: TestRun, store: Store | null = defaultStore()): void {
  try { store?.setItem(PREFIX + courseId, JSON.stringify(run)); } catch { /* storage full or blocked */ }
}

export function loadRun(courseId: string, store: Store | null = defaultStore()): TestRun | null {
  try {
    const raw = store?.getItem(PREFIX + courseId);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isRun(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearRun(courseId: string, store: Store | null = defaultStore()): void {
  try { store?.removeItem(PREFIX + courseId); } catch { /* ignore */ }
}
