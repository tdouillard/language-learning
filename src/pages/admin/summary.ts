import { GAMES } from "../../games/registry";
import { THEME_IDS } from "../../games/types";
import { FEATURE_KEYS, isEnabled, type Flags } from "../../services/settings";

export interface AdminSummary {
  featuresOn: number;
  featuresTotal: number;
  themesOn: number;
  themesTotal: number;
  /** Games a player can actually start: built, not switched off, and in a theme that is on. */
  gamesPlayable: number;
  gamesBuilt: number;
  gamesTotal: number;
  languagesOn: number;
  languagesTotal: number;
}

/** What players currently see, derived from the flags alone. `built` says whether a game id has an implementation. */
export function summarize(flags: Flags, languageCodes: readonly string[], built: (id: string) => boolean): AdminSummary {
  const themeOn = (id: string) => isEnabled(flags.themes, id);
  return {
    featuresOn: FEATURE_KEYS.filter((k) => flags.features[k]).length,
    featuresTotal: FEATURE_KEYS.length,
    themesOn: THEME_IDS.filter(themeOn).length,
    themesTotal: THEME_IDS.length,
    gamesPlayable: GAMES.filter((g) => built(g.id) && isEnabled(flags.games, g.id) && themeOn(g.theme)).length,
    gamesBuilt: GAMES.filter((g) => built(g.id)).length,
    gamesTotal: GAMES.length,
    languagesOn: languageCodes.filter((c) => isEnabled(flags.languages, c)).length,
    languagesTotal: languageCodes.length,
  };
}
