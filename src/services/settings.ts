/* User preferences (`user_settings.prefs`) and the admin flags (`app_flags`), with their defaults. A bad or missing
   value never throws: each field falls back to its default so a stale row cannot lock the user out. */
import { z } from "zod";
import { UI_LANGS } from "../i18n";
import { MECHANIC_IDS, SKILL_IDS, THEME_IDS } from "../games/types";

const SESSION_LENGTHS = ["short", "normal", "long"] as const;

export const prefsSchema = z.object({
  gameMode: z.enum(["recommended", "manual"]).catch("recommended"),
  preferredMechanics: z.array(z.enum(MECHANIC_IDS)).catch([]),
  preferredSkills: z.array(z.enum(SKILL_IDS)).catch([]),
  disabledThemes: z.array(z.enum(THEME_IDS)).catch([]),
  disabledGames: z.array(z.string()).catch([]),
  sessionLength: z.enum(SESSION_LENGTHS).catch("normal"),
  audioOn: z.boolean().catch(true),
  audioVolume: z.number().min(0).max(1).catch(0.8),
  reducedMotion: z.boolean().catch(false),
  uiLang: z.enum(UI_LANGS).nullable().catch(null), // null = follow the Hub / browser language
});
export type Prefs = z.infer<typeof prefsSchema>;
export const DEFAULT_PREFS: Prefs = prefsSchema.parse({});

/** Reads stored prefs of any shape; unknown keys are dropped, bad values become defaults. */
export function parsePrefs(raw: unknown): Prefs {
  return prefsSchema.parse(raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {});
}

/* ---- Admin flags: one `app_flags` row per key ---- */

export const FEATURE_KEYS = ["translator", "test", "dashboard", "achievements"] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const FLAG_KEYS = ["features", "themes", "games", "languages"] as const;
export type FlagKey = (typeof FLAG_KEYS)[number];

const boolMap = z.record(z.string(), z.boolean());

export const flagSchemas = {
  features: z.object({
    translator: z.boolean().catch(true),
    test: z.boolean().catch(true),
    dashboard: z.boolean().catch(true),
    achievements: z.boolean().catch(true),
  }),
  /** theme id -> enabled; a missing id means enabled. */
  themes: boolMap,
  /** game id -> enabled; a missing id means enabled. */
  games: boolMap,
  /** language code -> enabled; a missing code means enabled. */
  languages: boolMap,
} as const;

export interface Flags {
  features: Record<FeatureKey, boolean>;
  themes: Record<string, boolean>;
  games: Record<string, boolean>;
  languages: Record<string, boolean>;
}
export type FlagValue<K extends FlagKey> = Flags[K];

export const DEFAULT_FLAGS: Flags = {
  features: flagSchemas.features.parse({}),
  themes: {},
  games: {},
  languages: {},
};

/** Builds the flags from the `app_flags` rows (key -> json); missing or invalid rows give the defaults. */
export function resolveFlags(rows: Record<string, unknown> | null | undefined): Flags {
  const out: Flags = structuredClone(DEFAULT_FLAGS);
  if (!rows) return out;
  for (const key of FLAG_KEYS) {
    const parsed = flagSchemas[key].safeParse(rows[key]);
    if (parsed.success) (out as unknown as Record<string, unknown>)[key] = parsed.data;
  }
  return out;
}

/** Strict check for what an admin writes (reading is lenient, writing is not). */
export function validateFlag<K extends FlagKey>(key: K, value: unknown): FlagValue<K> {
  if (key === "features") {
    return z.strictObject(Object.fromEntries(FEATURE_KEYS.map((k) => [k, z.boolean()]))).parse(value) as FlagValue<K>;
  }
  return flagSchemas[key].parse(value) as FlagValue<K>;
}

/** Missing entries mean "enabled". */
export const isEnabled = (map: Record<string, boolean>, id: string): boolean => map[id] !== false;
