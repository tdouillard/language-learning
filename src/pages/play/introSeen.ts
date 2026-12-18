/* Which games' "how to play" cards a user has already seen. Kept per signed-in user in localStorage
   (a private-mode / blocked store just means the card shows again). */
const PREFIX = "learnings.introSeen.";

type Store = Pick<Storage, "getItem" | "setItem">;
const defaultStore = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

export function seenGames(userKey: string, store: Store | null = defaultStore()): string[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(PREFIX + userKey) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const hasSeenIntro = (userKey: string, gameId: string, store?: Store | null): boolean =>
  seenGames(userKey, store).includes(gameId);

export function markIntroSeen(userKey: string, gameId: string, store: Store | null = defaultStore()): void {
  const seen = seenGames(userKey, store);
  if (seen.includes(gameId)) return;
  try { store?.setItem(PREFIX + userKey, JSON.stringify([...seen, gameId])); } catch { /* storage full or blocked */ }
}
