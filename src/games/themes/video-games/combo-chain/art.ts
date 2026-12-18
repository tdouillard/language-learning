import type { PixelBuffer } from "../../../engine/pixelart";
import { buildSkyline } from "../_shared/backdrop";
import { NEON, NIGHT, VIOLET } from "../_shared/art";
import type { ChainLayout } from "./layout";

/** Dusk skyline behind the chain rail. */
export const buildWall = (L: ChainLayout): PixelBuffer => buildSkyline(L.width, L.height, 13, NIGHT, NEON.magenta, VIOLET);
