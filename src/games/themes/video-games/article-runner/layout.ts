import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.article-runner`. */
export interface RunnerTuning {
  hearts: number; approachMs: number; minApproachMs: number; approachSpeedUpMs: number;
  correctFeedbackMs: number; wrongRevealMs: number; hudHeight: number; timerBarWidth: number;
  promptHeight: number; promptMaxWidth: number; heroX: number; heroScale: number;
  groundFromBottom: number; lowestLift: number; topGap: number; maxRowStep: number;
  platformWidth: number; platformHeight: number; jumpLeadFrac: number; jumpArcPx: number;
  runStepMs: number; skylineSpeed: number; nebulaSpeed: number; groundSpeedBase: number;
  sparksCorrect: number; sparksWrong: number;
}

export interface RunnerLayout {
  width: number; height: number; hud: number;
  groundY: number; heroX: number; heroW: number; heroH: number;
  spawnX: number; arriveX: number;
  /** One platform per option; index 0 is the top row (matches the keyboard cursor). */
  rows: Rect[];
  prompt: Rect;
}

/** A staircase of platforms (one per option) rolls in from the right; the runner stands on the left. */
export function runnerLayout(width: number, height: number, t: RunnerTuning, options: number): RunnerLayout {
  const groundY = height - t.groundFromBottom;
  const heroW = 8 * t.heroScale;
  const heroH = 10 * t.heroScale;
  const heroX = t.heroX;
  const prompt: Rect = { x: Math.floor((width - Math.min(t.promptMaxWidth, width - 16)) / 2), y: t.hudHeight + 4, w: Math.min(t.promptMaxWidth, width - 16), h: t.promptHeight };
  const bottomY = groundY - t.lowestLift - t.platformHeight;
  const topY = prompt.y + prompt.h + t.topGap;
  const n = Math.max(1, options);
  const span = bottomY - topY;
  const rowStep = n > 1 ? Math.min(t.maxRowStep, Math.floor(span / (n - 1))) : 0;
  const rows = Array.from({ length: n }, (_, i) => ({
    x: 0, y: bottomY - (n - 1 - i) * rowStep, w: t.platformWidth, h: t.platformHeight,
  }));
  return {
    width, height, hud: t.hudHeight, groundY, heroX, heroW, heroH,
    spawnX: width,
    arriveX: heroX + heroW + Math.round(t.jumpLeadFrac * t.platformWidth),
    rows, prompt,
  };
}

/** x of the platform gate at `progress` (0 = spawn, 1 = arrived at the runner). */
export const gateX = (L: RunnerLayout, progress: number): number => Math.round(L.spawnX + (L.arriveX - L.spawnX) * progress);
