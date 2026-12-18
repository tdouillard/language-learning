/* Pure rules of the settings page: which games a player can still reach, and which switches may turn off. */
import { GAMES } from "../../games/registry";
import type { GameMeta, ThemeId } from "../../games/types";
import type { Flags, Prefs } from "../../services/settings";
import { isEnabled } from "../../services/settings";

export type Blocked = "lastTheme" | "lastGame";

/** Off for this player (their own choice) or for everyone (the admin's flag). */
export const themeOffByAdmin = (flags: Flags, theme: ThemeId): boolean => !isEnabled(flags.themes, theme);
export const gameOffByAdmin = (flags: Flags, g: GameMeta): boolean => !isEnabled(flags.games, g.id) || themeOffByAdmin(flags, g.theme);

export function gameAvailable(g: GameMeta, prefs: Prefs, flags: Flags): boolean {
  return !gameOffByAdmin(flags, g) && !prefs.disabledThemes.includes(g.theme) && !prefs.disabledGames.includes(g.id);
}

/** The games this player can play: the manual-mode lists and the recommender both start from these. */
export const availableGames = (prefs: Prefs, flags: Flags): GameMeta[] => GAMES.filter((g) => gameAvailable(g, prefs, flags));

const toggled = <T,>(list: readonly T[], item: T, on: boolean): T[] => (on ? list.filter((x) => x !== item) : [...new Set([...list, item])]);

export type Change = { patch: Pick<Prefs, "disabledThemes"> | Pick<Prefs, "disabledGames"> } | { blocked: Blocked };

/** Turns a theme on or off for the player. Turning off is refused when nothing playable would remain. */
export function changeTheme(prefs: Prefs, flags: Flags, theme: ThemeId, enabled: boolean): Change {
  const patch = { disabledThemes: toggled(prefs.disabledThemes, theme, enabled) };
  if (!enabled && availableGames({ ...prefs, ...patch }, flags).length === 0) return { blocked: "lastTheme" };
  return { patch };
}

export function changeGame(prefs: Prefs, flags: Flags, id: string, enabled: boolean): Change {
  const patch = { disabledGames: toggled(prefs.disabledGames, id, enabled) };
  if (!enabled && availableGames({ ...prefs, ...patch }, flags).length === 0) return { blocked: "lastGame" };
  return { patch };
}

/** Manual mode: ticking a game (un)ticks its mechanic, which is what the recommender is given. */
export const toggleList = <T,>(list: readonly T[], item: T): T[] => toggled(list, item, list.includes(item));

/** Skills offered in manual mode: only those some available game teaches. */
export const availableSkills = (games: readonly GameMeta[]): string[] => [...new Set(games.flatMap((g) => g.skills))];

export const pairKey = (target: string, source: string): string => `${target}>${source}`;
