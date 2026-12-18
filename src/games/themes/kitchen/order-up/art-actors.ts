import { PixelBuffer, drawGrid, shade } from "../../../engine/pixelart";
import { BROW, INK, NAVY, RED, SKIN, WHITE } from "../_shared/palette";
import { FOOD_LEGEND } from "../_shared/food-sprites";

/** Ramps and food sprites live in ../_shared; re-exported so order-up's imports keep working. */
export { SKIN, WHITE, WOOD, NAVY, RED, PLATE, GOOD, BAD, INK } from "../_shared/palette";
export { FOOD_GRIDS, FOOD_LEGEND, buildFood } from "../_shared/food-sprites";

export const HEART_GRID = ["..oo.oo..", ".orrorrro", "orhrrrrro", "orrrrrrro", ".orrrrro.", "..orrro..", "...ooo.."];

const ACTOR_W = 44;
const ACTOR_H = 72;

export function buildChef(): PixelBuffer {
  const b = new PixelBuffer(ACTOR_W, ACTOR_H);
  shade(b, 1, 42, 12, 22, WHITE, true); shade(b, 31, 42, 12, 22, WHITE, true);
  shade(b, 6, 36, 32, 36, WHITE, false);
  [0, 1, 2].forEach((i) => b.rect(21, 42 + i * 8, 2, 2, WHITE[0]));
  shade(b, 2, 60, 10, 8, SKIN, true); shade(b, 32, 60, 10, 8, SKIN, true);
  shade(b, 10, 16, 24, 22, SKIN, true);
  b.rect(16, 26, 3, 3, INK); b.rect(26, 26, 3, 3, INK);
  shade(b, 14, 32, 16, 5, ["#3a2412", "#5a3a20"], false);
  shade(b, 6, 6, 14, 14, WHITE, true); shade(b, 24, 6, 14, 14, WHITE, true);
  shade(b, 13, 0, 18, 16, WHITE, true); shade(b, 10, 14, 24, 7, WHITE, false);
  return b;
}

export function buildCustomer(): PixelBuffer {
  const b = new PixelBuffer(ACTOR_W, ACTOR_H);
  shade(b, 1, 42, 12, 22, NAVY, true); shade(b, 31, 42, 12, 22, NAVY, true);
  shade(b, 6, 36, 32, 36, NAVY, false); shade(b, 12, 34, 20, 6, RED, false);
  shade(b, 2, 60, 10, 8, SKIN, true); shade(b, 32, 60, 10, 8, SKIN, true);
  shade(b, 10, 14, 24, 22, SKIN, true);
  b.rect(16, 24, 3, 3, INK); b.rect(26, 24, 3, 3, INK);
  b.rect(15, 21, 6, 1, BROW); b.rect(25, 21, 6, 1, BROW);
  shade(b, 6, 6, 32, 10, RED, true); b.rect(21, 2, 2, 5, INK);
  return b;
}

export const buildHeart = (): PixelBuffer => drawGrid(HEART_GRID, FOOD_LEGEND, 9, 8);
