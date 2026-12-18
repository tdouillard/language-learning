import type { Pen } from "../../../engine/pixel";

const HEART_X = 4;
const HEART_STEP = 11;
const HEART_Y = 2;
const BAR_X = 44;
const BAR_PAD = 1;
const BAR_Y = 4;
const BAR_H = 4;
const CHIP_W = 44;
const CHIP_MARGIN = 6;
const SCORE_W = 24;
const GAP = 12;
const MIN_BAR = 24;

export interface HudLayout {
  heartX: number; heartStep: number; heartY: number;
  barX: number; barW: number; barY: number;
  scoreX: number; chipX: number; chipW: number;
}

/** Hearts | time bar | score | language chip; the bar shrinks on narrow (portrait) screens. */
export function hudLayout(width: number, maxBarWidth: number): HudLayout {
  const chipX = width - CHIP_W - CHIP_MARGIN;
  const scoreX = chipX - GAP - SCORE_W;
  const barMax = scoreX - GAP - BAR_X - 2 * BAR_PAD;
  return {
    heartX: HEART_X, heartStep: HEART_STEP, heartY: HEART_Y, barX: BAR_X,
    barW: Math.max(MIN_BAR, Math.min(maxBarWidth, barMax)), barY: BAR_Y, scoreX, chipX, chipW: CHIP_W,
  };
}

/** Time bar fill (the frame is a pre-rendered panel). */
export function drawTimeBar(pen: Pen, h: HudLayout, fraction: number, low: boolean): void {
  const w = Math.round(h.barW * Math.min(1, Math.max(0, fraction)));
  pen.rect(low ? "#e63946" : "#58c04a", h.barX + BAR_PAD, h.barY, w, BAR_H);
  pen.rect("#ffffff", h.barX + BAR_PAD, h.barY, w, 1, 0.33);
}

export function drawPatience(pen: Pen, x: number, y: number, w: number, fraction: number, low: boolean): void {
  pen.rect("#2a1a0e", x, y, w, 3);
  pen.rect(low ? "#e63946" : "#58c04a", x, y, Math.round(w * Math.min(1, Math.max(0, fraction))), 3);
}

/** Pixel ✓ / ✗ marks so correctness never depends on colour alone. */
const CHECK: readonly (readonly [number, number])[] = [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]];
const CROSS: readonly (readonly [number, number])[] = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [4, 0], [3, 1], [1, 3], [0, 4]];

export function drawMark(pen: Pen, ok: boolean, x: number, y: number, scale: number): void {
  pen.rect("#160c10", x - scale, y - scale, 9 * scale, 7 * scale, 0.7);
  for (const [dx, dy] of ok ? CHECK : CROSS) pen.rect(ok ? "#8be070" : "#f06a76", x + dx * scale, y + dy * scale, scale, scale);
}
