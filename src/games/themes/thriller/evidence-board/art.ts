import { PixelBuffer } from "../../../engine/pixelart";
import { buildPanel, buildVignette, buildWall } from "../_shared/art";
import { catenary, strokePath } from "../_shared/draw";
import { BAD, GOOD, NAVY, PAPER } from "../_shared/palette";
import { stringEnds } from "./layout";
import type { EvidenceLayout, EvidenceTuning } from "./layout";

/** Night wall and vignette behind the board. */
export function buildBackdrop(L: EvidenceLayout): PixelBuffer {
  const b = new PixelBuffer(L.width, L.height);
  b.blit(buildWall(L.width, L.height, L.hud, L.horizon), 0, 0);
  b.blit(buildVignette(L.width, L.height, L.hud), 0, 0);
  return b;
}

/** Paper clue card; the caller places it at (x - 1, y - 1). */
export const buildClue = (w: number, h: number): PixelBuffer => buildPanel(w, h, PAPER);
/** Navy match card; the caller places it at (x - 1, y - 1). */
export const buildMatch = (w: number, h: number): PixelBuffer => buildPanel(w, h, NAVY);

/** Full-size layer with the string between clue `l` and match `r`, drawn in good (linked) or bad (wrong) colours. */
export function buildString(L: EvidenceLayout, l: number, r: number, t: EvidenceTuning, bad: boolean): PixelBuffer {
  const b = new PixelBuffer(L.width, L.height);
  const { from, to } = stringEnds(L, l, r);
  const pts = catenary(from[0], from[1], to[0], to[1], t.stringSag, t.stringSteps);
  strokePath(b, pts, bad ? BAD : GOOD, t.stringThickness);
  return b;
}
