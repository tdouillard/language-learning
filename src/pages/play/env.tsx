import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { AdminFlags, GamePrefs } from "../../learning/recommender";
import { createMemoryStore } from "../../session/memoryStore";
import type { Course, SessionStore } from "../../session/types";

/** What the Play page needs from the rest of the app. The data layer provides it through <PlayEnvProvider>. */
export interface PlayEnv {
  /** Active course; undefined = pick a default from the available content. */
  course?: Course;
  store: SessionStore;
  prefs: GamePrefs;
  admin?: AdminFlags;
  gameCount?: number;
  /** Per-skill weakness 0..1, e.g. from fluency tests and recent accuracy. */
  weakness?: Record<string, number>;
  reducedMotion?: boolean;
  /** Signed-in user id: keys per-user UI memory such as which game intros were seen. */
  userKey?: string;
}

export const DEFAULT_PREFS: GamePrefs = { mode: "recommended", preferredMechanics: [], preferredSkills: [], disabledThemes: [], disabledGames: [] };

/** Fallback used until the data layer is wired: in-memory progress (lost on reload). */
const fallback: PlayEnv = { store: createMemoryStore(), prefs: DEFAULT_PREFS };

const PlayEnvContext = createContext<PlayEnv>(fallback);
export const usePlayEnv = (): PlayEnv => useContext(PlayEnvContext);

export function PlayEnvProvider({ value, children }: { value: PlayEnv; children: ReactNode }) {
  return <PlayEnvContext.Provider value={value}>{children}</PlayEnvContext.Provider>;
}
