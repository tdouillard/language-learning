import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.combo-chain`. */
export interface ChainTuning {
  hearts: number; maxMistakes: number; chainBaseMs: number; chainPerTokenMs: number;
  correctFeedbackMs: number; wrongRevealMs: number; shuffleTries: number;
  hudHeight: number; timerBarWidth: number;
  blockHeight: number; blockGap: number; blockPadX: number; minBlockWidth: number;
  railTop: number; railGap: number; poolBottomMargin: number;
  shakeMs: number; shakePx: number; pulseMs: number; sparksCorrect: number; sparksWrong: number;
  charPx: number; blockMaxW: number; cardMargin: number; timerBarH: number;
}

export interface ChainLayout {
  width: number; height: number; hud: number; cols: number;
  rail: Rect[]; timer: Rect; pool: Rect[];
}

/** Grid of `n` cells, `cols` per row, centred; rows advance downwards from y0. */
function grid(n: number, cols: number, w: number, h: number, gap: number, width: number, y0: number): Rect[] {
  const c = Math.max(1, Math.min(cols, n));
  const x0 = Math.floor((width - (c * w + (c - 1) * gap)) / 2);
  return Array.from({ length: n }, (_, i) => ({ x: x0 + (i % c) * (w + gap), y: y0 + Math.floor(i / c) * (h + gap), w, h }));
}

/** Chain rail on top (blocks lock in as the chain grows), a timer bar, then the shuffled blocks to pick from. */
export function chainLayout(width: number, height: number, t: ChainTuning, n: number, longest: number): ChainLayout {
  const bw = Math.max(t.minBlockWidth, Math.min(t.blockMaxW, longest * t.charPx + 2 * t.blockPadX));
  const cols = Math.max(1, Math.min(n, Math.floor((width - 2 * t.cardMargin + t.blockGap) / (bw + t.blockGap))));
  const rail = grid(n, cols, bw, t.blockHeight, t.blockGap, width, t.hudHeight + t.railTop);
  const railRows = Math.ceil(n / cols);
  const railBottom = t.hudHeight + t.railTop + railRows * (t.blockHeight + t.blockGap);
  const timer: Rect = { x: Math.floor((width - t.timerBarWidth) / 2), y: railBottom + t.railGap, w: t.timerBarWidth, h: t.timerBarH };
  const pool = grid(n, cols, bw, t.blockHeight, t.blockGap, width, timer.y + timer.h + t.railGap);
  return { width, height, hud: t.hudHeight, cols, rail, timer, pool };
}
