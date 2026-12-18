import { learningConfig } from "./config";
import type { GameMeta, LearningConfig, Rng } from "./types";

export interface GamePrefs {
  mode: "recommended" | "manual";
  preferredMechanics: string[];
  preferredSkills: string[];
  disabledThemes: string[];
  disabledGames: string[];
}

export interface AdminFlags {
  disabledGames: string[];
  disabledThemes: string[];
}

export interface RecommendInput {
  games: readonly GameMeta[];
  /** 0 (strong) .. 1 (weak) per skill. Missing skills use the configured default. */
  weakness: Record<string, number>;
  prefs: GamePrefs;
  admin?: AdminFlags;
  /** Skills the active course supports; games needing others are excluded. */
  supportedSkills?: readonly string[];
  /** Most recent game ids, oldest first. */
  recentGameIds?: readonly string[];
  config?: LearningConfig;
}

export interface RankedGame {
  game: GameMeta;
  weight: number;
}

export function eligibleGames(input: RecommendInput): GameMeta[] {
  const { prefs, admin, supportedSkills } = input;
  const supported = supportedSkills ? new Set(supportedSkills) : null;
  return input.games.filter(
    (g) =>
      !prefs.disabledGames.includes(g.id) &&
      !prefs.disabledThemes.includes(g.theme) &&
      !admin?.disabledGames.includes(g.id) &&
      !admin?.disabledThemes.includes(g.theme) &&
      (!supported || g.skills.every((s) => supported.has(s))),
  );
}

function matchesPreference(g: GameMeta, prefs: GamePrefs): boolean {
  return prefs.preferredMechanics.includes(g.mechanic) || g.skills.some((s) => prefs.preferredSkills.includes(s));
}

/** Weighted candidates, highest weight first (ties by id). Manual mode restricts to preferences when any are set. */
export function rankGames(input: RecommendInput): RankedGame[] {
  const cfg = (input.config ?? learningConfig).recommender;
  const { prefs } = input;
  const hasPrefs = prefs.preferredMechanics.length > 0 || prefs.preferredSkills.length > 0;
  let pool = eligibleGames(input);
  if (prefs.mode === "manual" && hasPrefs) pool = pool.filter((g) => matchesPreference(g, prefs));

  const recent = (input.recentGameIds ?? []).slice(-cfg.recentWindow);
  return pool
    .map((game) => {
      const weakness =
        game.skills.length === 0
          ? cfg.defaultWeakness
          : game.skills.reduce((sum, s) => sum + (input.weakness[s] ?? cfg.defaultWeakness), 0) / game.skills.length;
      let weight = prefs.mode === "manual" ? 1 : cfg.baseWeight + cfg.weaknessWeight * weakness;
      if (prefs.mode === "recommended" && hasPrefs && matchesPreference(game, prefs)) weight *= cfg.preferenceBoost;
      if (recent.includes(game.id)) weight *= cfg.recentPenalty;
      return { game, weight };
    })
    .sort((a, b) => b.weight - a.weight || a.game.id.localeCompare(b.game.id));
}

/** Weighted random pick among the ranked games; null when nothing is eligible. */
export function pickNextGame(input: RecommendInput, rng: Rng): GameMeta | null {
  const ranked = rankGames(input);
  if (ranked.length === 0) return null;
  const total = ranked.reduce((s, r) => s + r.weight, 0);
  let roll = rng() * total;
  for (const r of ranked) {
    roll -= r.weight;
    if (roll < 0) return r.game;
  }
  return ranked[ranked.length - 1].game;
}

/** Pick `count` games, feeding each pick into the recent list so sessions vary. */
export function pickSessionGames(input: RecommendInput, count: number, rng: Rng): GameMeta[] {
  const picked: GameMeta[] = [];
  const recent = [...(input.recentGameIds ?? [])];
  for (let i = 0; i < count; i++) {
    const game = pickNextGame({ ...input, recentGameIds: recent }, rng);
    if (!game) break;
    picked.push(game);
    recent.push(game.id);
  }
  return picked;
}
