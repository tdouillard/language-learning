import { PixelBuffer } from "../../../engine/pixelart";
import { buildPanel, buildVignette, buildWall } from "../_shared/art";
import { PAPER } from "../_shared/palette";
import type { SuspectLayout } from "./layout";

/** Night wall and vignette for the line-up room. */
export function buildBackdrop(L: SuspectLayout): PixelBuffer {
  const b = new PixelBuffer(L.width, L.height);
  b.blit(buildWall(L.width, L.height, L.hud, L.horizon), 0, 0);
  b.blit(buildVignette(L.width, L.height, L.hud), 0, 0);
  return b;
}

/** Paper plate under each suspect; the caller places it at (x - 1, y - 1). */
export const buildPlate = (w: number, h: number): PixelBuffer => buildPanel(w, h, PAPER);
