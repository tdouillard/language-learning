export interface BlasterTuning {
  hearts: number; fallMs: number; minFallMs: number; fallSpeedUpMs: number; bulletSpeedPerMs: number;
  correctFeedbackMs: number; wrongRevealMs: number;
  hudHeight: number; timerBarWidth: number; promptHeight: number; promptMaxWidth: number;
  fieldTopGap: number; shipFromBottom: number; labelHeight: number; labelGap: number; labelMargin: number;
  portraitColumns: number; portraitLabelHeight: number; portraitLabelFont: number; labelFont: number; rowGap: number;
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
  /** Lane grid: lanes fill `columns` per row, row-major. Landscape has one row (columns === lanes). */
  columns: number; rows: number; rowStride: number; labelHeight: number; labelFont: number;
  fieldTop: number; shipY: number; blockH: number; travel: number; labelW: number;
  prompt: Rect; enemyW: number; shipW: number; shipH: number;
}

/**
 * Everything derives from the internal resolution, so landscape (320x180) and portrait (180x320) share code.
 * Portrait packs the lanes into `portraitColumns` columns and stacks the extra rows, which keeps labels wide.
 */
export function buildLayout(width: number, height: number, t: BlasterTuning, lanes: number): BlasterLayout {
  const portrait = height > width;
  const columns = portrait ? Math.max(1, Math.min(lanes, t.portraitColumns)) : lanes;
  const rows = Math.ceil(lanes / columns);
  const laneW = width / columns;
  const labelHeight = portrait ? t.portraitLabelHeight : t.labelHeight;
  const labelFont = portrait ? t.portraitLabelFont : t.labelFont;
  const fieldTop = t.hudHeight + t.fieldTopGap;
  const shipH = SHIP_SIZE.h * t.shipScale;
  const shipY = height - t.shipFromBottom;
  const blockH = ENEMY_SIZE.h * t.enemyScale + t.labelGap + labelHeight;
  const rowStride = blockH + t.rowGap;
  const promptW = Math.min(t.promptMaxWidth, width - 2 * PROMPT_MARGIN);
  return {
    width, height, hud: t.hudHeight, lanes, laneW, columns, rows, rowStride, labelHeight, labelFont,
    fieldTop, shipY, blockH,
    travel: shipY - fieldTop - blockH - ENEMY_CLEARANCE - (rows - 1) * rowStride,
    labelW: Math.floor(laneW) - 2 * t.labelMargin,
    prompt: { x: Math.round((width - promptW) / 2), y: t.hudHeight + 4, w: promptW, h: t.promptHeight },
    enemyW: ENEMY_SIZE.w * t.enemyScale, shipW: SHIP_SIZE.w * t.shipScale, shipH,
  };
}

export const laneCenter = (l: BlasterLayout, lane: number): number => Math.round(((lane % l.columns) + 0.5) * l.laneW);

/** Row of a lane in the grid (0 = top). */
export const laneRow = (l: BlasterLayout, lane: number): number => Math.floor(lane / l.columns);

/**
 * Lane under a point, clamped to the field. The column comes from x; in a multi-row grid y picks the row
 * (the field is split evenly), and a lane that does not exist falls back to the last one in that column.
 */
export function laneAt(l: BlasterLayout, x: number, y = 0): number {
  const col = Math.max(0, Math.min(l.columns - 1, Math.floor(x / l.laneW)));
  const span = Math.max(1, l.shipY - l.fieldTop);
  const row = Math.max(0, Math.min(l.rows - 1, Math.floor(((y - l.fieldTop) / span) * l.rows)));
  let lane = row * l.columns + col;
  while (lane >= l.lanes) lane -= l.columns;
  return Math.max(0, lane);
}

/**
 * Lane reached from `lane` by a key press. Landscape (one row) steps left/right through the lanes; a multi-row
 * grid moves by column with dx and by row with dy. Moves off the grid, or onto a missing cell, stay put.
 */
export function stepLane(l: BlasterLayout, lane: number, dx: number, dy: number, count = l.lanes): number {
  if (l.rows === 1) return Math.max(0, Math.min(count - 1, lane + dx));
  const col = Math.max(0, Math.min(l.columns - 1, (lane % l.columns) + dx));
  const row = Math.max(0, Math.min(l.rows - 1, laneRow(l, lane) + dy));
  const next = row * l.columns + col;
  return next < count ? next : lane;
}

/**
 * Top-left of a correct/wrong mark (`markW` x `markH` px) centred on the enemy body whose top is `top`. Inside the
 * body, never above it, so a bottom-row mark cannot cover the label of the row above.
 */
export function markPos(l: BlasterLayout, lane: number, top: number, markW: number, markH: number): { x: number; y: number } {
  return { x: laneCenter(l, lane) - Math.round(markW / 2), y: top + Math.round((ENEMY_SIZE.h * (l.enemyW / ENEMY_SIZE.w) - markH) / 2) };
}

/** Top-left y of the enemy block of `lane` for normalised fall progress `y`. */
export const enemyTop = (l: BlasterLayout, y: number, lane = 0): number =>
  Math.round(l.fieldTop + y * l.travel + laneRow(l, lane) * l.rowStride);

/** Screen y of a bullet at normalised field position `y` (1 = ship nose), meeting the enemy block's bottom edge. */
export function bulletY(l: BlasterLayout, y: number, lane = 0, enemyY = 0): number {
  if (l.rows === 1) return Math.round(l.fieldTop + y * l.travel + l.blockH);
  // Multi-row grid: rows sit at different heights, so the bullet travels from the ship to its own lane's block.
  const start = l.shipY - ENEMY_CLEARANCE;
  const end = enemyTop(l, enemyY, lane) + l.blockH;
  const progress = enemyY >= 1 ? 1 : Math.max(0, Math.min(1, (1 - y) / (1 - enemyY)));
  return Math.round(start + (end - start) * progress);
}
