import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.panel-shuffle`. */
export interface PanelTuning {
  hearts: number; itemMs: number; correctFeedbackMs: number; wrongRevealMs: number; reshuffleTries: number;
  hudHeight: number; timerBarWidth: number; patienceBarH: number; lowPatience: number;
  boardTopGap: number; margin: number; poolGap: number;
  colsLandscape: number; colsPortrait: number; panelMaxW: number; panelMaxH: number; panelGap: number;
  poolColsLandscape: number; poolColsPortrait: number; chipMaxW: number; chipH: number; chipGap: number;
  captionH: number; captionInset: number; captionTextSize: number; chipTextSize: number; badgeSize: number; badgeTextSize: number;
  markSize: number; artSize: number; artGap: number; textPad: number; shakePx: number; shakeMs: number; shakePeriodMs: number;
}

export interface PanelLayout {
  width: number; height: number; hud: number; barY: number;
  /** Story slots, in reading order. */
  panels: Rect[];
  /** Movable word chips; index = pool index. */
  chips: Rect[];
  /** True when a panel is tall enough to show its picture above the caption. */
  artFits: boolean;
}

/** Centred grid of `n` cells with `cols` per row, starting at `y0`. */
function grid(n: number, cols: number, w: number, h: number, gap: number, areaW: number, areaX: number, y0: number): Rect[] {
  const used = Math.min(cols, n) * w + (Math.min(cols, n) - 1) * gap;
  const x0 = areaX + Math.floor((areaW - used) / 2);
  return Array.from({ length: n }, (_, i) => ({ x: x0 + (i % cols) * (w + gap), y: y0 + Math.floor(i / cols) * (h + gap), w, h }));
}

/**
 * Panels (the answer, 4 in a row on landscape, 2 columns on portrait) above the pool of word chips.
 * `n` is the most tokens in any item; panel height shrinks to whatever is left under the HUD and above the pool.
 */
export function panelLayout(width: number, height: number, t: PanelTuning, n: number): PanelLayout {
  const portrait = height > width;
  const cols = Math.max(1, Math.min(portrait ? t.colsPortrait : t.colsLandscape, n));
  const poolCols = Math.max(1, Math.min(portrait ? t.poolColsPortrait : t.poolColsLandscape, n));
  const rows = Math.ceil(n / cols);
  const poolRows = Math.ceil(n / poolCols);
  const areaW = width - 2 * t.margin;
  const barY = t.hudHeight + 1;
  const top = barY + t.patienceBarH + t.boardTopGap;
  const poolH = poolRows * t.chipH + (poolRows - 1) * t.chipGap;
  const poolY = height - t.margin - poolH;
  const pw = Math.min(t.panelMaxW, Math.floor((areaW - (cols - 1) * t.panelGap) / cols));
  const ph = Math.min(t.panelMaxH, Math.floor((poolY - t.poolGap - top - (rows - 1) * t.panelGap) / rows));
  const cw = Math.min(t.chipMaxW, Math.floor((areaW - (poolCols - 1) * t.chipGap) / poolCols));
  return {
    width, height, hud: t.hudHeight, barY,
    panels: grid(n, cols, pw, ph, t.panelGap, areaW, t.margin, top),
    chips: grid(n, poolCols, cw, t.chipH, t.chipGap, areaW, t.margin, poolY),
    artFits: ph >= t.captionH + t.artSize + t.artGap + t.badgeSize / 2,
  };
}
