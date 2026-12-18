export interface BlasterTuning {
  hearts: number; fallMs: number; minFallMs: number; fallSpeedUpMs: number; bulletSpeedPerMs: number;
  correctFeedbackMs: number; wrongRevealMs: number;
  hudHeight: number; timerBarWidth: number; promptHeight: number; promptMaxWidth: number;
  fieldTopGap: number; shipFromBottom: number; labelHeight: number; labelGap: number; labelMargin: number;
  enemyScale: number; shipScale: number; shipSlideMs: number; enemyBobPx: number; enemyBobMs: number;
  starSpeedFar: number; starSpeedNear: number; sparksCorrect: number; sparksWrong: number;
}

export interface Rect { x: number; y: number; w: number; h: number }

/** Native (unscaled) sprite sizes produced by art.ts. */
export const ENEMY_SIZE = { w: 16, h: 14 } as const;
export const SHIP_SIZE = { w: 15, h: 14 } as const;
const PROMPT_MARGIN = 8;
const ENEMY_CLEARANCE = 4;

export interface BlasterLayout {
  width: number; height: number; hud: number; lanes: number; laneW: number;
  fieldTop: number; shipY: number; blockH: number; travel: number; labelW: number;
  prompt: Rect; enemyW: number; shipW: number; shipH: number;
}

/** Everything derives from the internal resolution, so landscape (320x180) and portrait (180x320) share code. */
export function buildLayout(width: number, height: number, t: BlasterTuning, lanes: number): BlasterLayout {
  const laneW = width / lanes;
  const fieldTop = t.hudHeight + t.fieldTopGap;
  const shipH = SHIP_SIZE.h * t.shipScale;
  const shipY = height - t.shipFromBottom;
  const blockH = ENEMY_SIZE.h * t.enemyScale + t.labelGap + t.labelHeight;
  const promptW = Math.min(t.promptMaxWidth, width - 2 * PROMPT_MARGIN);
  return {
    width, height, hud: t.hudHeight, lanes, laneW, fieldTop, shipY, blockH,
    travel: shipY - fieldTop - blockH - ENEMY_CLEARANCE,
    labelW: Math.floor(laneW) - 2 * t.labelMargin,
    prompt: { x: Math.round((width - promptW) / 2), y: t.hudHeight + 4, w: promptW, h: t.promptHeight },
    enemyW: ENEMY_SIZE.w * t.enemyScale, shipW: SHIP_SIZE.w * t.shipScale, shipH,
  };
}

export const laneCenter = (l: BlasterLayout, lane: number): number => Math.round((lane + 0.5) * l.laneW);

/** Lane index under an x coordinate, clamped to the field. */
export const laneAt = (l: BlasterLayout, x: number): number => Math.max(0, Math.min(l.lanes - 1, Math.floor(x / l.laneW)));

/** Top-left y of an enemy block for normalised fall progress `y`. */
export const enemyTop = (l: BlasterLayout, y: number): number => Math.round(l.fieldTop + y * l.travel);

/** Screen y of a bullet at normalised field position `y` (1 = ship nose), meeting the enemy block's bottom edge. */
export const bulletY = (l: BlasterLayout, y: number): number => Math.round(l.fieldTop + y * l.travel + l.blockH);
