import { FOOD_GRIDS, FOOD_LEGEND } from "../../games/themes/kitchen/_shared/food-sprites";
import type { SpriteSet } from "../types";

/* Kitchen food sprites live with the kitchen games; the registry only re-exports them under `food/<name>`. */
export const FOOD: SpriteSet = Object.fromEntries(
  Object.entries(FOOD_GRIDS).map(([name, rows]) => [name, { rows, legend: FOOD_LEGEND }]),
);
