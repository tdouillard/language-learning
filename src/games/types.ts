import type { Container } from "pixi.js";
import type { AudioPlayer } from "./engine/audio";
import type { InputAction } from "./engine/input";
import type { Rng } from "./engine/rng";
import type { ScoringConfig } from "./engine/scoring";
import type { CountdownTimer } from "./engine/timer";

export const THEME_IDS = ["video-games", "comics", "thriller", "kitchen"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const MECHANIC_IDS = [
  "shooter", "runner", "typer", "doors", "chain", "cloze-panel", "shuffle", "catcher",
  "memory", "sort-bins", "listen-pick", "dials", "connect", "timed-choice", "error-spot", "builder",
] as const;
export type MechanicId = (typeof MECHANIC_IDS)[number];

export const SKILL_IDS = [
  "vocab", "gender", "conjugation", "order", "listening", "spelling", "grammar", "morphology",
] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export const ITEM_SHAPES = [
  "pair", "choice", "cloze", "sequence", "categorize", "form-build", "listen-choose", "spell", "error-spot",
] as const;
export type ItemShape = (typeof ITEM_SHAPES)[number];

/** Difficulty tiers: recognise (see/hear and pick), recall (produce/build), judge (spot errors under pressure). */
export const TIER_IDS = ["recognise", "recall", "judge"] as const;
export type TierId = (typeof TIER_IDS)[number];

// ---- Generic item shapes (language-agnostic; produced by src/content generators) ----
export interface PairItem { shape: "pair"; id: string; a: string; b: string; image?: string }
export interface ChoiceItem { shape: "choice"; id: string; prompt: string; options: string[]; answer: number; audio?: string }
export interface ClozeItem { shape: "cloze"; id: string; before: string; after: string; options: string[]; answer: number }
/** `tokens` are in the CORRECT order; games shuffle them. */
export interface SequenceItem { shape: "sequence"; id: string; tokens: string[] }
export interface CategorizeItem { shape: "categorize"; id: string; label: string; bins: string[]; bin: number; image?: string }
export interface FormBuildItem { shape: "form-build"; id: string; prompt: string; parts: string[]; target: string }
export interface ListenOption { label: string; image?: string }
export interface ListenChooseItem {
  shape: "listen-choose"; id: string;
  /** Text spoken (TTS fallback) and shown in the speech bubble. */
  text: string; audio?: string; options: ListenOption[]; answer: number;
}
export interface SpellItem { shape: "spell"; id: string; prompt: string; target: string; audio?: string }
export interface ErrorSpotItem { shape: "error-spot"; id: string; sentences: string[]; wrong: number }

export type GameItem =
  | PairItem | ChoiceItem | ClozeItem | SequenceItem | CategorizeItem
  | FormBuildItem | ListenChooseItem | SpellItem | ErrorSpotItem;

// ---- Contract ----
export interface ItemResult { itemId: string; correct: boolean; ms: number }
export interface GameResult { gameId: string; itemResults: ItemResult[]; score: number; durationMs: number }

export interface FeatureRequirement { feature: string; display?: string }

/** Pure data, declared in config/games.json. */
export interface GameMeta {
  id: string; theme: ThemeId; mechanic: MechanicId; skills: SkillId[]; itemShape: ItemShape; tier: TierId;
  durationSec: [number, number]; minItems: number; maxItems: number;
  requires: FeatureRequirement[]; titleKey: string;
}

export interface GameContext {
  items: GameItem[];
  lang: string;
  audio: AudioPlayer;
  rng: Rng;
  /** Per-game tuning from config/games.json `tuning[id]`. */
  config: Record<string, unknown>;
  scoring: ScoringConfig;
  /** Shared game clock; the runtime ticks it, games only read it for their HUD. */
  timer: CountdownTimer;
  palette: number[];
  width: number;
  height: number;
  portrait: boolean;
  reducedMotion: boolean;
}

export interface GameInstance {
  readonly view: Container;
  /** Called once when the countdown ends. */
  start(): void;
  /** `active` is false during the countdown (animate only, no game logic). */
  update(dtMs: number, active: boolean): void;
  handle(action: InputAction): void;
  isOver(): boolean;
  result(): Omit<GameResult, "durationMs">;
  destroy(): void;
}

export interface GameDefinition extends GameMeta {
  create(ctx: GameContext): GameInstance;
}
