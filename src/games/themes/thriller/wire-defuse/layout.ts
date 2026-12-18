import { hudHeight, rowRects, stackRects } from "../_shared/layout";
import type { Rect } from "../_shared/layout";

/** Values from config/games.json `tuning.wire-defuse`. */
export interface WireDefuseTuning {
  hearts: number; baseMs: number; minMs: number; shrinkMs: number; correctFeedbackMs: number; wrongRevealMs: number;
  lowFuse: number; horizonFrac: number;
  noteWidth: number; noteHeight: number; noteGapY: number; noteTextSize: number; textPad: number;
  fuseInset: number; fuseH: number;
  tileMargin: number; tileWidth: number; tileHeight: number; tileStackHeight: number; tileGap: number;
  cardsFromBottom: number; tileTextSize: number; tileTextPad: number;
  cardInset: number; cardNumberSize: number; markScale: number;
  spineX: number; spineW: number;
  wireSag: number; wireSteps: number; wireThickness: number;
}

export type Pt = [number, number];

export interface Wire { from: Pt; to: Pt }

export interface WireDefuseLayout {
  width: number; height: number; hud: number; horizon: number;
  note: Rect; fuse: Rect; tiles: Rect[]; wires: Wire[];
  /** Portrait only: vertical spine the wires plug into (null in landscape). */
  spine: Rect | null;
}

/**
 * Landscape: a prompt note across the top, wires fan down from it to a row of tiles along the bottom.
 * Portrait: the note on top, a spine down the left, tiles stacked to the right with one wire each.
 */
export function buildLayout(width: number, height: number, t: WireDefuseTuning, optionCount: number): WireDefuseLayout {
  const hud = hudHeight();
  const portrait = height > width;
  const note: Rect = {
    x: Math.round((width - Math.min(t.noteWidth, width - 2 * t.tileMargin)) / 2), y: hud + t.noteGapY,
    w: Math.min(t.noteWidth, width - 2 * t.tileMargin), h: t.noteHeight,
  };
  const fuse: Rect = {
    x: note.x + t.textPad, y: note.y + note.h - t.fuseInset - t.fuseH, w: note.w - 2 * t.textPad, h: t.fuseH,
  };
  const noteBottom = note.y + note.h;
  if (portrait) {
    const areaX = t.spineX + t.spineW + t.tileGap;
    const area: Rect = { x: areaX, y: noteBottom + t.noteGapY, w: width - areaX - t.tileMargin, h: height - noteBottom - t.noteGapY - t.cardsFromBottom };
    const tiles = stackRects(area, optionCount, area.w, t.tileStackHeight, t.tileGap);
    const fromX = t.spineX + Math.floor(t.spineW / 2);
    const wires = tiles.map((r) => ({ from: [fromX, r.y + Math.floor(r.h / 2)] as Pt, to: [r.x, r.y + Math.floor(r.h / 2)] as Pt }));
    return {
      width, height, hud, horizon: Math.round(height * t.horizonFrac), note, fuse, tiles, wires,
      spine: { x: t.spineX, y: noteBottom, w: t.spineW, h: height - noteBottom },
    };
  }
  const area: Rect = { x: t.tileMargin, y: height - t.cardsFromBottom - t.tileHeight, w: width - 2 * t.tileMargin, h: t.tileHeight };
  const tiles = rowRects(area, optionCount, t.tileWidth, t.tileHeight, t.tileGap);
  const wires = tiles.map((r, i) => ({
    from: [note.x + Math.round(((i + 1) * note.w) / (optionCount + 1)), noteBottom] as Pt,
    to: [r.x + Math.floor(r.w / 2), r.y] as Pt,
  }));
  return { width, height, hud, horizon: Math.round(height * t.horizonFrac), note, fuse, tiles, wires, spine: null };
}
