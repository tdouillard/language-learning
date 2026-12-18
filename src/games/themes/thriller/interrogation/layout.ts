import { hudHeight, rowRects, stackRects } from "../_shared/layout";
import type { Rect } from "../_shared/layout";
import { BUST_H, BUST_W } from "../_shared/people";

/** Values from config/games.json `tuning.interrogation`. */
export interface InterrogationTuning {
  hearts: number; patienceMs: number; correctFeedbackMs: number; wrongRevealMs: number; lowPatience: number;
  horizonFrac: number;
  bustX: number; bustGapY: number; bustBobPx: number; bustBobMs: number;
  bubbleMaxWidth: number; bubbleHeight: number; bubbleGapX: number; bubbleTailX: number; textPad: number;
  patienceGapY: number; patienceBarH: number;
  lampTopW: number; lampBottomW: number;
  cardMargin: number; cardsFromBottom: number; cardMaxWidth: number; cardHeight: number; cardStackHeight: number; cardGap: number;
  cardTextSize: number; cardTextPad: number; cardNumberSize: number; cardInset: number; markScale: number;
}

export interface InterrogationLayout {
  width: number; height: number; hud: number; horizon: number;
  bust: Rect; bubble: Rect; patience: Rect; cards: Rect[];
  /** Top edge of the card area; the lamp cone ends here. */
  cardTop: number;
  /** Lamp sits above the witness. */
  lampX: number;
}

/**
 * Landscape: witness top-left, speech bubble to its right, answer cards in one row along the bottom.
 * Portrait: witness and bubble at the top, answer cards stacked below. Both derive from the internal resolution.
 */
export function buildLayout(width: number, height: number, t: InterrogationTuning, optionCount: number): InterrogationLayout {
  const hud = hudHeight();
  const portrait = height > width;
  const bust: Rect = { x: t.bustX, y: hud + t.bustGapY, w: BUST_W, h: BUST_H };
  const bubbleX = bust.x + BUST_W + t.bubbleGapX;
  const bubble: Rect = { x: bubbleX, y: bust.y, w: Math.min(t.bubbleMaxWidth, width - bubbleX - t.bustX), h: t.bubbleHeight };
  const patience: Rect = {
    x: bubble.x + t.textPad, y: bubble.y + bubble.h + t.patienceGapY, w: bubble.w - 2 * t.textPad, h: t.patienceBarH,
  };
  const below = bust.y + bust.h + t.bustGapY;
  const area: Rect = portrait
    ? { x: t.cardMargin, y: below, w: width - 2 * t.cardMargin, h: height - below - t.cardsFromBottom }
    : { x: t.cardMargin, y: height - t.cardsFromBottom - t.cardHeight, w: width - 2 * t.cardMargin, h: t.cardHeight };
  const cards = portrait
    ? stackRects(area, optionCount, area.w, t.cardStackHeight, t.cardGap)
    : rowRects(area, optionCount, t.cardMaxWidth, t.cardHeight, t.cardGap);
  return {
    width, height, hud, horizon: Math.round(height * t.horizonFrac), bust, bubble, patience, cards,
    cardTop: area.y, lampX: bust.x + BUST_W / 2,
  };
}
