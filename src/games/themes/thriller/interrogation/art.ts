import { PixelBuffer } from "../../../engine/pixelart";
import { buildBubble, buildCone, buildPanel, buildVignette, buildWall } from "../_shared/art";
import { PAPER } from "../_shared/palette";
import type { InterrogationLayout, InterrogationTuning } from "./layout";

/** Night wall, baseboard, lamp cone over the witness and the vignette, composed once. */
export function buildBackdrop(L: InterrogationLayout, t: InterrogationTuning): PixelBuffer {
  const b = new PixelBuffer(L.width, L.height);
  b.blit(buildWall(L.width, L.height, L.hud, L.horizon), 0, 0);
  b.blit(buildCone(L.width, L.height, L.lampX, L.hud, L.cardTop, t.lampTopW, t.lampBottomW), 0, 0);
  b.blit(buildVignette(L.width, L.height, L.hud), 0, 0);
  return b;
}

/** Paper answer card (shaded 1px outline); the caller places it at (x - 1, y - 1). */
export const buildCardPanel = (w: number, h: number): PixelBuffer => buildPanel(w, h, PAPER);

/** Paper speech bubble with its tail on the left; the caller places it at (x - 1, y - 1). */
export const buildSpeech = (w: number, h: number, tailX: number): PixelBuffer => buildBubble(w, h, tailX);
