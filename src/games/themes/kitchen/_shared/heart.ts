import { drawGrid } from "../../../engine/pixelart";
import type { PixelBuffer } from "../../../engine/pixelart";
import { FOOD_LEGEND } from "./food-sprites";

/** Lives icon for the kitchen HUD (same art as order-up's heart; kept here so shared kitchen games do not import a game). */
export const HEART_GRID = ["..oo.oo..", ".orrorrro", "orhrrrrro", "orrrrrrro", ".orrrrro.", "..orrro..", "...ooo.."];

export const buildHeart = (): PixelBuffer => drawGrid(HEART_GRID, FOOD_LEGEND, 9, 8);
