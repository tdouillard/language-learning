import type { Rect } from "../../thriller/_shared/layout";

/** Tuning shared by every "assemble tokens" kitchen game (values come from config/games.json). */
export interface AssembleTuning {
  hearts: number; itemMs: number; correctFeedbackMs: number; wrongRevealMs: number; reshuffleTries: number;
  hudHeight: number; timerBarWidth: number; lowPatience: number;
  topGapY: number; cardMargin: number; promptH: number; promptTextSize: number; promptPad: number;
  patienceGapY: number; patienceBarH: number; stripGapY: number; poolGapY: number;
  stripCols: number; poolCols: number; chipMaxW: number; chipH: number; chipGap: number;
  chipTextSize: number; markScale: number; markInset: number; markBoxW: number;
}

export interface AssembleLayout {
  width: number; height: number; hud: number;
  prompt: Rect; patience: Rect;
  /** Slots where the player builds the answer, in order. */
  strip: Rect[];
  /** Movable tokens; index = the token's stable pool index. */
  pool: Rect[];
}

/** Centred grid of `n` cells, `cols` per row; cells shrink to fit the width. */
function grid(area: Rect, n: number, cols: number, maxW: number, h: number, gap: number, y0: number): Rect[] {
  const c = Math.max(1, Math.min(cols, n));
  const w = Math.min(maxW, Math.floor((area.w - (c - 1) * gap) / c));
  const x0 = area.x + Math.floor((area.w - (c * w + (c - 1) * gap)) / 2);
  return Array.from({ length: n }, (_, i) => ({
    x: x0 + (i % c) * (w + gap),
    y: y0 + Math.floor(i / c) * (h + gap),
    w,
    h,
  }));
}

/** Rows of rows: prompt on top, the answer strip in the middle, the token pool at the bottom. `n` = most tokens in any item. */
export function assembleLayout(width: number, height: number, t: AssembleTuning, n: number): AssembleLayout {
  const top = t.hudHeight + t.topGapY;
  const inner: Rect = { x: t.cardMargin, y: top, w: width - 2 * t.cardMargin, h: height - top - t.cardMargin };
  const prompt: Rect = { x: inner.x, y: top, w: inner.w, h: t.promptH };
  const patience: Rect = { x: inner.x, y: top + t.promptH + t.patienceGapY, w: inner.w, h: t.patienceBarH };
  const stripY = patience.y + patience.h + t.stripGapY;
  const strip = grid(inner, n, t.stripCols, t.chipMaxW, t.chipH, t.chipGap, stripY);
  const stripRows = Math.ceil(n / Math.max(1, Math.min(t.stripCols, n)));
  const poolY = stripY + stripRows * (t.chipH + t.chipGap) + t.poolGapY;
  const pool = grid(inner, n, t.poolCols, t.chipMaxW, t.chipH, t.chipGap, poolY);
  return { width, height, hud: t.hudHeight, prompt, patience, strip, pool };
}
