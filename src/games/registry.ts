import { z } from "zod";
import { RAW_GAMES } from "./config";
import { ITEM_SHAPES, MECHANIC_IDS, SKILL_IDS, THEME_IDS, TIER_IDS } from "./types";
import type { GameDefinition, GameMeta, ThemeId } from "./types";

export const MIN_DURATION_SEC = 60;
export const MAX_DURATION_SEC = 180;

const metaSchema = z.object({
  id: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
  theme: z.enum(THEME_IDS),
  mechanic: z.enum(MECHANIC_IDS),
  skills: z.array(z.enum(SKILL_IDS)).min(1),
  itemShape: z.enum(ITEM_SHAPES),
  tier: z.enum(TIER_IDS),
  durationSec: z
    .tuple([z.number(), z.number()])
    .refine(([lo, hi]) => lo >= MIN_DURATION_SEC && hi <= MAX_DURATION_SEC && lo <= hi, "duration must be within 60-180 s"),
  minItems: z.number().int().positive(),
  maxItems: z.number().int().positive(),
  requires: z.array(z.object({ feature: z.string(), display: z.string().optional() })),
  titleKey: z.string().regex(/^games\.[a-z-]+\.title$/),
}).refine((g) => g.minItems <= g.maxItems, "minItems must be <= maxItems");

/** All 20 games, declared as data in config/games.json and validated at load. */
export const GAMES: readonly GameMeta[] = z.array(metaSchema).parse(RAW_GAMES);

export const getGameMeta = (id: string): GameMeta | undefined => GAMES.find((g) => g.id === id);
export const gamesByTheme = (theme: ThemeId): GameMeta[] => GAMES.filter((g) => g.theme === theme);

type GameModule = { create: GameDefinition["create"] };

/**
 * Games are discovered from the folder layout: src/games/themes/<theme>/<game-id>/index.ts exporting `create`.
 * Adding a game means adding that folder (and its entry in config/games.json); nothing else to register.
 * Every other declared id is not playable yet. Each game is a lazy chunk.
 */
const LOADERS: Record<string, () => Promise<GameModule>> = Object.fromEntries(
  Object.entries(import.meta.glob<GameModule>("./themes/*/*/index.ts")).map(([path, load]) => [path.split("/").at(-2) ?? path, load]),
);

export const isImplemented = (id: string): boolean => id in LOADERS;
export const implementedGameIds = (): string[] => Object.keys(LOADERS);

export async function loadGame(id: string): Promise<GameDefinition> {
  const meta = getGameMeta(id);
  if (!meta) throw new Error(`Unknown game: ${id}`);
  const loader = LOADERS[id];
  if (!loader) throw new Error(`Game not implemented yet: ${id}`);
  const mod = await loader();
  return { ...meta, create: mod.create };
}
