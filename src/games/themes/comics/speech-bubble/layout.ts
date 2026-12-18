import { hudHeight, rowRects, stackRects } from "../../thriller/_shared/layout";
import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.speech-bubble`. */
export interface BubbleTuning {
  hearts: number; patienceMs: number; correctFeedbackMs: number; wrongRevealMs: number; lowPatience: number;
  hudHeight: number; timerBarWidth: number; sparksCorrect: number; sparksWrong: number;
  bubbleMaxW: number; bubbleH: number; bubbleTop: number; bubbleTailX: number; textSize: number; textPad: number;
  patienceGapY: number; patienceBarH: number;
  boxMargin: number; boxGap: number; boxH: number; boxMaxW: number; boxStackH: number; boxesFromBottom: number;
  markScale: number; markBoxW: number; markInset: number;
}

export interface BubbleLayout {
  width: number; height: number; hud: number;
  bubble: Rect; patience: Rect; boxes: Rect[];
}

/** Speech bubble across the top with its patience bar under it; the answer boxes sit in a row (landscape) or column (portrait). */
export function bubbleLayout(width: number, height: number, t: BubbleTuning, options: number): BubbleLayout {
  const hud = hudHeight();
  const bw = Math.min(t.bubbleMaxW, width - 2 * t.boxMargin);
  const bubble: Rect = { x: Math.floor((width - bw) / 2), y: hud + t.bubbleTop, w: bw, h: t.bubbleH };
  const patience: Rect = { x: bubble.x + t.textPad, y: bubble.y + bubble.h + t.patienceGapY, w: bubble.w - 2 * t.textPad, h: t.patienceBarH };
  const top = patience.y + patience.h + t.boxGap * 2;
  const area = { x: t.boxMargin, y: top, w: width - 2 * t.boxMargin, h: height - top - t.boxesFromBottom };
  const portrait = height > width;
  const boxes = portrait
    ? stackRects(area, options, area.w, t.boxStackH, t.boxGap)
    : rowRects({ ...area, y: height - t.boxesFromBottom - t.boxH, h: t.boxH }, options, t.boxMaxW, t.boxH, t.boxGap);
  return { width, height, hud, bubble, patience, boxes };
}
