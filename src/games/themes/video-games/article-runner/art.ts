import { drawGrid } from "../../../engine/pixelart";
import type { PixelBuffer } from "../../../engine/pixelart";
import { buildGridFloor, buildSkyline } from "../_shared/backdrop";
import { NEON, NIGHT, VIOLET } from "../_shared/art";
import type { RunnerLayout } from "./layout";

const HERO_ROWS = [
  "..hhhh..",
  ".hhhhhhh",
  ".hssssh.",
  ".skssks.",
  "..ssss..",
  ".bbbbbb.",
  "bbbbbbbb",
  ".bbbbbb.",
  "..kk.kk.",
  "..kk.kk.",
];
const HERO_LEGEND: Readonly<Record<string, string>> = { h: NEON.magenta, s: "#ffd9b0", b: NEON.cyan, k: "#0b0b1e" };

/** The runner: a small pixel figure (8 x 10 cells), scaled up by the caller. */
export const buildHero = (): PixelBuffer => drawGrid(HERO_ROWS, HERO_LEGEND);

/** Night skyline behind the platforms. */
export const buildSky = (L: RunnerLayout): PixelBuffer => buildSkyline(L.width, L.groundY, 7, NIGHT, NEON.magenta, VIOLET);

/** Neon grid floor under the runner. */
export const buildFloor = (L: RunnerLayout): PixelBuffer => buildGridFloor(L.width, L.height - L.groundY, 0, NIGHT, NEON.magenta);
