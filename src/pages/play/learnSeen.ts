/* Which lessons' "Learn" steps a user has already seen. Kept per signed-in user in localStorage, keyed by lesson id
   (a private-mode / blocked store just means the Learn step shows again). Mirrors introSeen.ts. */
const PREFIX = "learnings.learnSeen.";

type Store = Pick<Storage, "getItem" | "setItem">;
const defaultStore = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

export function seenLessons(userKey: string, store: Store | null = defaultStore()): string[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(PREFIX + userKey) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const hasSeenLearn = (userKey: string, lessonId: string, store?: Store | null): boolean =>
  seenLessons(userKey, store).includes(lessonId);

export function markLearnSeen(userKey: string, lessonId: string, store: Store | null = defaultStore()): void {
  const seen = seenLessons(userKey, store);
  if (seen.includes(lessonId)) return;
  try { store?.setItem(PREFIX + userKey, JSON.stringify([...seen, lessonId])); } catch { /* storage full or blocked */ }
}
