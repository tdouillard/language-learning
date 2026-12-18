import type { Rect } from "../../thriller/_shared/layout";
import { BUST_W } from "../_shared/art-actors";

/** Values from config/games.json `tuning.letter-rescue`. */
export interface RescueTuning {
  hearts: number; fallMs: number; spawnEveryMs: number; needChance: number; wordMs: number;
  correctFeedbackMs: number; wrongRevealMs: number; laneGap: number;
  lanesLandscape: number; lanesPortrait: number;
  hudHeight: number; timerBarWidth: number; sparksCorrect: number; sparksWrong: number;
  progressTop: number; progressSlotW: number; progressSlotH: number; progressGap: number;
  tileSize: number; catchFromBottom: number; heroScale: number;
  markScale: number; markMs: number; markLift: number;
}

export interface RescueLayout {
  width: number; height: number; hud: number;
  progress: Rect[];
  laneTop: number; catchY: number; laneW: number; tile: number;
  /** Hero rectangle for lane `i` (the hero stands on the catch line). */
  hero: (lane: number) => Rect;
  heroSize: number;
}

/** Word progress across the top, lanes in between, the hero on the catch line at the bottom. */
export function rescueLayout(width: number, height: number, t: RescueTuning, lanes: number, letters: number): RescueLayout {
  const hud = t.hudHeight;
  const cols = Math.max(1, letters);
  const pw = Math.min(t.progressSlotW, Math.floor((width - 2 * t.progressGap - (cols - 1) * t.progressGap) / cols));
  const pxW = cols * pw + (cols - 1) * t.progressGap;
  const progress = Array.from({ length: cols }, (_, i) => ({
    x: Math.floor((width - pxW) / 2) + i * (pw + t.progressGap), y: hud + t.progressTop, w: pw, h: t.progressSlotH,
  }));
  const laneTop = hud + t.progressTop + t.progressSlotH + t.progressGap * 2;
  const laneW = Math.floor(width / lanes);
  const heroSize = BUST_W * t.heroScale;
  const catchY = height - heroSize - t.catchFromBottom;
  return {
    width, height, hud, progress, laneTop, catchY, laneW, tile: t.tileSize, heroSize,
    hero: (lane: number) => ({ x: lane * laneW + Math.floor((laneW - heroSize) / 2), y: catchY, w: heroSize, h: heroSize }),
  };
}
