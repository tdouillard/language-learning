import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.spice-rack`. */
export interface SpiceTuning {
  hearts: number; patienceMs: number; correctFeedbackMs: number; wrongRevealMs: number; lowPatience: number;
  hudHeight: number; timerBarWidth: number; cardMargin: number;
  jarW: number; jarH: number; jarLabelH: number; jarTopGapY: number;
  patienceGapY: number; patienceBarH: number; patienceMaxW: number;
  drawerMaxW: number; drawerH: number; drawerGap: number; drawerBottomGap: number; drawerTextSize: number; drawerTextY: number;
  markScale: number; markInset: number; markBoxW: number;
}

export interface SpiceLayout {
  width: number; height: number; hud: number;
  jar: Rect; patience: Rect; drawers: Rect[];
}

/** A jar with the word on top, its patience bar under it, and one drawer per category along the bottom. */
export function spiceLayout(width: number, height: number, t: SpiceTuning, bins: number): SpiceLayout {
  const hud = t.hudHeight;
  const jar: Rect = { x: Math.floor((width - t.jarW) / 2), y: hud + t.jarTopGapY, w: t.jarW, h: t.jarH };
  const pw = Math.min(t.patienceMaxW, width - 2 * t.cardMargin);
  const patience: Rect = { x: Math.floor((width - pw) / 2), y: jar.y + jar.h + t.patienceGapY, w: pw, h: t.patienceBarH };
  const n = Math.max(1, bins);
  const dw = Math.min(t.drawerMaxW, Math.floor((width - 2 * t.cardMargin - (n - 1) * t.drawerGap) / n));
  const x0 = Math.floor((width - (n * dw + (n - 1) * t.drawerGap)) / 2);
  const dy = height - t.drawerBottomGap - t.drawerH;
  const drawers = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (dw + t.drawerGap), y: dy, w: dw, h: t.drawerH }));
  return { width, height, hud, jar, patience, drawers };
}
