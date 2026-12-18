import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.villain-memory`. */
export interface MemoryTuning {
  pairsPerBoard: number; mismatchHoldMs: number; boardPauseMs: number;
  hudHeight: number; timerBarWidth: number; sparksCorrect: number; sparksWrong: number;
  colsLandscape: number; colsPortrait: number; cellMaxW: number; cellMaxH: number; cellGap: number;
  cardMargin: number; cardTopGap: number; cardBottomGap: number; textSize: number; textPad: number;
  markScale: number; markInset: number;
}

export interface MemoryLayout { width: number; height: number; hud: number; cells: Rect[] }

/** A grid of face-down cards, sized for the largest board (pairsPerBoard * 2 cards). */
export function memoryLayout(width: number, height: number, t: MemoryTuning): MemoryLayout {
  const hud = t.hudHeight;
  const portrait = height > width;
  const n = t.pairsPerBoard * 2;
  const cols = Math.max(1, Math.min(portrait ? t.colsPortrait : t.colsLandscape, n));
  const rows = Math.ceil(n / cols);
  const top = hud + t.cardTopGap;
  const areaH = height - top - t.cardBottomGap;
  const cw = Math.min(t.cellMaxW, Math.floor((width - 2 * t.cardMargin - (cols - 1) * t.cellGap) / cols));
  const ch = Math.min(t.cellMaxH, Math.floor((areaH - (rows - 1) * t.cellGap) / rows));
  const x0 = Math.floor((width - (cols * cw + (cols - 1) * t.cellGap)) / 2);
  const cells = Array.from({ length: n }, (_, i) => ({
    x: x0 + (i % cols) * (cw + t.cellGap),
    y: top + Math.floor(i / cols) * (ch + t.cellGap),
    w: cw,
    h: ch,
  }));
  return { width, height, hud, cells };
}
