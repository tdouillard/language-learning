export type ConditionType = "words_learned" | "sessions" | "streak_days" | "games_played" | "perfect_game";

export interface Condition {
  type: ConditionType;
  count: number;
  /** Language code; omitted or "*" = across all languages. */
  lang?: string;
}

export interface AchievementDef {
  id: string;
  condition: Condition;
}

export interface LangStats {
  wordsLearned: number;
  sessions: number;
  streakDays: number;
  gamesPlayed: number;
  perfectGames: number;
}

export interface Stats {
  perLang: Record<string, LangStats>;
}

const EMPTY: LangStats = { wordsLearned: 0, sessions: 0, streakDays: 0, gamesPlayed: 0, perfectGames: 0 };

const FIELD: Record<ConditionType, keyof LangStats> = {
  words_learned: "wordsLearned",
  sessions: "sessions",
  streak_days: "streakDays",
  games_played: "gamesPlayed",
  perfect_game: "perfectGames",
};

export function statValue(stats: Stats, cond: Condition): number {
  const field = FIELD[cond.type];
  if (cond.lang && cond.lang !== "*") return (stats.perLang[cond.lang] ?? EMPTY)[field];
  const values = Object.values(stats.perLang).map((s) => s[field]);
  // A streak is not additive across languages: take the best one.
  if (cond.type === "streak_days") return values.reduce((m, v) => Math.max(m, v), 0);
  return values.reduce((sum, v) => sum + v, 0);
}

export function isConditionMet(stats: Stats, cond: Condition): boolean {
  return statValue(stats, cond) >= cond.count;
}

/** Ids of achievements met by `stats` that are not in `unlocked`. */
export function newlyUnlocked(
  defs: readonly AchievementDef[],
  stats: Stats,
  unlocked: ReadonlySet<string> | readonly string[],
): string[] {
  const have = new Set(unlocked);
  return defs.filter((d) => !have.has(d.id) && isConditionMet(stats, d.condition)).map((d) => d.id);
}
