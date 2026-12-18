import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.chop-chop`. */
export interface ChopTuning {
  hearts: number; slots: number; matchMax: number; roundMs: number; settleMs: number;
  hudHeight: number; timerBarWidth: number; lowPatience: number;
  topGapY: number; cardMargin: number; recipeH: number; recipeTextSize: number; recipePad: number; knifeScale: number;
  timerGapY: number; timerBarH: number; gridGapY: number; cols: number; cellMaxW: number; cellH: number; cellGap: number;
  foodScale: number; cellLabelSize: number; cellLabelBottom: number; markScale: number; markInset: number; markBoxW: number;
}

export interface ChopLayout {
  width: number; height: number; hud: number;
  recipe: Rect; timer: Rect; cells: Rect[];
}

/** Recipe card on top with the rule, a timer bar under it, and the ingredients on a grid of cells (`slots` of them). */
export function chopLayout(width: number, height: number, t: ChopTuning): ChopLayout {
  const top = t.hudHeight + t.topGapY;
  const recipe: Rect = { x: t.cardMargin, y: top, w: width - 2 * t.cardMargin, h: t.recipeH };
  const timer: Rect = { x: recipe.x, y: recipe.y + recipe.h + t.timerGapY, w: recipe.w, h: t.timerBarH };
  const gridY = timer.y + timer.h + t.gridGapY;
  const cols = Math.max(1, Math.min(t.cols, t.slots));
  const rows = Math.ceil(t.slots / cols);
  const cellW = Math.min(t.cellMaxW, Math.floor((width - 2 * t.cardMargin - (cols - 1) * t.cellGap) / cols));
  const cellH = Math.min(t.cellH, Math.floor((height - gridY - t.cardMargin - (rows - 1) * t.cellGap) / rows));
  const gridW = cols * cellW + (cols - 1) * t.cellGap;
  const x0 = Math.floor((width - gridW) / 2);
  const cells = Array.from({ length: t.slots }, (_, i) => ({
    x: x0 + (i % cols) * (cellW + t.cellGap),
    y: gridY + Math.floor(i / cols) * (cellH + t.cellGap),
    w: cellW,
    h: cellH,
  }));
  return { width, height, hud: t.hudHeight, recipe, timer, cells };
}
