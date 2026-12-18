import { drawGrid } from "../../../engine/pixelart";
import type { PixelBuffer } from "../../../engine/pixelart";
import { buildSkyline } from "../_shared/backdrop";
import { NEON, NIGHT, VIOLET } from "../_shared/art";
import type { BossLayout } from "./layout";

/** The boss: a 12 x 12 pixel monster (horns, eyes, teeth), scaled up by the caller. */
const BOSS_ROWS = [
  "...y....y...",
  "..yyy..yyy..",
  "..vvvvvvvv..",
  ".vvvvvvvvvv.",
  ".vkkvvvvkkv.",
  ".vkkvvvvkkv.",
  ".vvvvvvvvvv.",
  ".vvwvwvwvvv.",
  ".vvvvvvvvvv.",
  "..vvvvvvvv..",
  "..vv....vv..",
  ".yy......yy.",
];
const BOSS_LEGEND: Readonly<Record<string, string>> = { y: NEON.magenta, v: "#a01f8f", k: NEON.yellow, w: "#ffffff" };

export const buildBoss = (): PixelBuffer => drawGrid(BOSS_ROWS, BOSS_LEGEND, 12, 12);

/** Arena backdrop: a night skyline behind the boss. */
export const buildArena = (L: BossLayout): PixelBuffer => buildSkyline(L.width, L.height, 11, NIGHT, NEON.lime, VIOLET);
