import raw from "../../config/games.json";
import type { ScaleConfig } from "./engine/scaling";
import type { ScoringConfig } from "./engine/scoring";
import type { GameMeta, ThemeId } from "./types";

export interface EngineConfig extends ScaleConfig {
  countdownMs: number;
  countdownStepMs: number;
  maxFrameMs: number;
  scoring: ScoringConfig;
}

export interface ThemeConfig { palette: string[] }

export const ENGINE_CONFIG = raw.engine as EngineConfig;
export const THEMES = raw.themes as Record<ThemeId, ThemeConfig>;
export const RAW_GAMES = raw.games as unknown as GameMeta[];
export const TUNING = raw.tuning as Record<string, Record<string, unknown>>;
