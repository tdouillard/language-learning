import { hudHeight, rowRects, stackRects } from "../_shared/layout";
import type { Rect } from "../_shared/layout";
import { BUST_H, BUST_W } from "../_shared/people";

/** Values from config/games.json `tuning.suspect-lineup`. */
export interface SuspectTuning {
  hearts: number; patienceMs: number; correctFeedbackMs: number; wrongRevealMs: number; lowPatience: number;
  horizonFrac: number; topGapY: number; patienceGapY: number; patienceBarH: number; cardMargin: number;
  slotMaxWidth: number; slotGap: number; slotInnerGap: number; captionH: number; portraitSlotH: number;
  captionPad: number; captionTextSize: number; bustBobPx: number; bustBobMs: number;
  markScale: number; cardInset: number; cardNumberSize: number;
}

export interface SuspectLayout {
  width: number; height: number; hud: number; horizon: number;
  patience: Rect;
  /** Whole slot (portrait + caption) that the player can point at. */
  slots: Rect[];
  busts: Rect[];
  captions: Rect[];
}

/**
 * Landscape: suspects side by side, each portrait above its caption.
 * Portrait: suspects stacked, portrait on the left and caption on the right of each slot.
 */
export function buildLayout(width: number, height: number, t: SuspectTuning, optionCount: number): SuspectLayout {
  const hud = hudHeight();
  const portrait = height > width;
  const top = hud + t.topGapY;
  const patience: Rect = { x: t.cardMargin, y: hud + t.patienceGapY, w: width - 2 * t.cardMargin, h: t.patienceBarH };
  const area: Rect = { x: t.cardMargin, y: top, w: width - 2 * t.cardMargin, h: height - top - t.cardMargin };
  const base = { width, height, hud, horizon: Math.round(height * t.horizonFrac), patience };
  if (portrait) {
    const slots = stackRects(area, optionCount, area.w, t.portraitSlotH, t.slotGap);
    const busts = slots.map((s) => ({ x: s.x, y: s.y + Math.floor((s.h - BUST_H) / 2), w: BUST_W, h: BUST_H }));
    const captions = slots.map((s) => ({ x: s.x + BUST_W + t.slotInnerGap, y: s.y, w: s.w - BUST_W - t.slotInnerGap, h: s.h }));
    return { ...base, slots, busts, captions };
  }
  const slotH = BUST_H + t.slotInnerGap + t.captionH;
  const slots = rowRects(area, optionCount, t.slotMaxWidth, slotH, t.slotGap);
  const busts = slots.map((s) => ({ x: s.x + Math.floor((s.w - BUST_W) / 2), y: s.y, w: BUST_W, h: BUST_H }));
  const captions = slots.map((s) => ({ x: s.x, y: s.y + BUST_H + t.slotInnerGap, w: s.w, h: t.captionH }));
  return { ...base, slots, busts, captions };
}
