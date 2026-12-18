import { hudHeight } from "../_shared/layout";
import type { Rect } from "../_shared/layout";

/** Values from config/games.json `tuning.evidence-board`. */
export interface EvidenceTuning {
  hearts: number; pairsPerRound: number; wrongFeedbackMs: number; roundClearMs: number; quickLinkMs: number;
  horizonFrac: number; topGapY: number; cardMargin: number; columnGap: number; rowGap: number; maxRowH: number;
  cardTextSize: number; cardTextPad: number; stringSag: number; stringSteps: number; stringThickness: number; markScale: number;
}

export type Pt = [number, number];

export interface EvidenceLayout {
  width: number; height: number; hud: number; horizon: number;
  left: Rect[]; right: Rect[];
}

/** Clues on the left, matches on the right, one row per pair; both columns share the same rows so strings run straight across. */
export function buildLayout(width: number, height: number, t: EvidenceTuning, rows: number): EvidenceLayout {
  const hud = hudHeight();
  const top = hud + t.topGapY;
  const colW = Math.floor((width - 2 * t.cardMargin - t.columnGap) / 2);
  const areaH = height - top - t.cardMargin;
  const rowH = Math.min(t.maxRowH, Math.floor((areaH - (rows - 1) * t.rowGap) / rows));
  const y = (i: number) => top + i * (rowH + t.rowGap);
  const left = Array.from({ length: rows }, (_, i) => ({ x: t.cardMargin, y: y(i), w: colW, h: rowH }));
  const right = Array.from({ length: rows }, (_, i) => ({ x: width - t.cardMargin - colW, y: y(i), w: colW, h: rowH }));
  return { width, height, hud, horizon: Math.round(height * t.horizonFrac), left, right };
}

/** Where a string leaves the left card and where it lands on the right card (mid-edges). */
export function stringEnds(L: EvidenceLayout, l: number, r: number): { from: Pt; to: Pt } {
  const a = L.left[l];
  const b = L.right[r];
  return { from: [a.x + a.w, a.y + Math.floor(a.h / 2)], to: [b.x, b.y + Math.floor(b.h / 2)] };
}
