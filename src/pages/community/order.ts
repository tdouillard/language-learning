import type { CommunityStats } from "../../services/schemas";

export type Card = CommunityStats["cards"][number];
export type CardOrder = "alpha" | "shuffle";

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
/** Fixed salt: the shuffled order is the same on every visit and for every viewer (it is not random per render). */
const SHUFFLE_SALT = "learnings-community";

/** FNV-1a 32-bit hash, enough to scatter names deterministically. */
function hash(text: string): number {
  let h = FNV_OFFSET;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), FNV_PRIME) >>> 0;
  }
  return h;
}

/** Alphabetical, or a stable shuffle. Never ordered by anything a player did. */
export function orderCards(cards: readonly Card[], order: CardOrder, locale: string): Card[] {
  const byName = (a: Card, b: Card) => a.display_name.localeCompare(b.display_name, locale, { sensitivity: "base" });
  if (order === "alpha") return [...cards].sort(byName);
  const key = (c: Card) => hash(`${SHUFFLE_SALT}:${c.display_name}`);
  return [...cards].sort((a, b) => key(a) - key(b) || byName(a, b));
}

export interface LanguageShare { lang: string; pct: number }
const PERCENT = 100;

/** Share of learners per language, listed alphabetically by code so the list is not a popularity ranking. */
export function languageShares(stats: Pick<CommunityStats, "players" | "languages">): LanguageShare[] {
  const peak = Math.max(1, stats.players, ...stats.languages.map((l) => l.learners));
  return [...stats.languages]
    .sort((a, b) => a.lang.localeCompare(b.lang))
    .map((l) => ({ lang: l.lang, pct: Math.min(PERCENT, Math.round((l.learners / peak) * PERCENT)) }));
}
