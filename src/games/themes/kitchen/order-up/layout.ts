export interface OrderUpTuning {
  hearts: number; patienceMs: number; correctFeedbackMs: number; wrongRevealMs: number; lowPatience: number;
  hudHeight: number; counterFromBottom: number; actorAboveCounter: number; chefX: number; customerFromRight: number;
  dishWidth: number; dishHeight: number; dishYFromBottom: number; minDishGap: number;
  spriteScale: number; dishBobPx: number; dishBobMs: number;
  bubbleWidth: number; bubbleHeight: number; bubbleMarginRight: number; bubbleAboveActor: number;
  actorBobPx: number; actorBobMs: number; timerBarWidth: number;
  steamEveryMs: number; steamLifeMs: number; steamRisePerMs: number;
  sparkLifeMs: number; sparkSpread: number; sparkLift: number; sparkRand: number; gravityPerMs2: number;
  sparksCorrect: number; sparksWrong: number;
}

export interface Rect { x: number; y: number; w: number; h: number }

export interface Layout {
  width: number; height: number; hud: number;
  counterTop: number; actorY: number; chefX: number; customerX: number;
  bubble: Rect; dishes: Rect[];
}

/** All positions derive from the internal resolution, so landscape (320x180) and portrait (180x320) share code. */
export function buildLayout(width: number, height: number, t: OrderUpTuning, optionCount: number): Layout {
  const counterTop = height - t.counterFromBottom;
  const actorY = counterTop - t.actorAboveCounter;
  const dishW = Math.min(t.dishWidth, Math.floor((width - (optionCount + 1) * t.minDishGap) / optionCount));
  const gap = Math.floor((width - optionCount * dishW) / (optionCount + 1));
  const bubbleW = Math.min(t.bubbleWidth, width - 2 * t.minDishGap);
  return {
    width, height, hud: t.hudHeight, counterTop, actorY, chefX: t.chefX, customerX: width - t.customerFromRight,
    bubble: { x: width - t.bubbleMarginRight - bubbleW, y: actorY - t.bubbleAboveActor, w: bubbleW, h: t.bubbleHeight },
    dishes: Array.from({ length: optionCount }, (_, i) => ({
      x: gap + i * (dishW + gap), y: height - t.dishYFromBottom, w: dishW, h: t.dishHeight,
    })),
  };
}
