import { PixelBuffer, shade } from "../../../engine/pixelart";
import { AMBER, INK, NAVY, NIGHT, SHIRT, SKIN, SKIN_DARK, STEEL } from "./palette";

export const BUST_W = 40;
export const BUST_H = 52;

export interface Look {
  coat: readonly string[]; skin: readonly string[]; tie: string;
  hat: readonly string[] | null; hatStyle: "fedora" | "cap";
  hair: readonly string[] | null; glasses: boolean; moustache: boolean; band: string;
}

const BASE: Look = { coat: NAVY, skin: SKIN, tie: "#b3202f", hat: null, hatStyle: "fedora", hair: null, glasses: false, moustache: false, band: "#b3202f" };
const GREY_COAT = ["#2a2f3a", "#4a5060", "#7a7f8c", "#aab0bc"];
const BROWN_COAT = ["#2e1c10", "#4a2e18", "#6a4424", "#8a6634"];
const GREEN_COAT = ["#0f2a20", "#1b4a38", "#2c6e54", "#44967a"];
const HAIR_DARK = ["#05070d", "#16233f", "#24396b", "#3d5a99"];
const HAIR_RED = ["#4a1408", "#7a2a10", "#b3501c", "#d9803c"];
const HAIR_GREY = ["#4a5060", "#7a7f8c", "#aab0bc", "#d8dce4"];
const HAT_GREY = ["#16191f", "#2a2f3a", "#4a5060", "#6a7080"];

/** Original suspect looks: hat, cap, bald with moustache, bobbed hair with glasses. Cycle by index. */
export const LOOKS: readonly Look[] = [
  { ...BASE, coat: GREY_COAT, hat: HAT_GREY, hatStyle: "fedora" },
  { ...BASE, coat: BROWN_COAT, skin: SKIN_DARK, moustache: true, tie: AMBER[1] },
  { ...BASE, coat: GREEN_COAT, skin: SKIN, hair: HAIR_RED, glasses: true, tie: "#e5e5e5" },
  { ...BASE, coat: NAVY, hat: ["#3b0b10", "#7a1620", "#b3202f", "#d94a58"], hatStyle: "cap", hair: HAIR_GREY, band: AMBER[2] },
  { ...BASE, coat: BROWN_COAT, skin: SKIN_DARK, hair: HAIR_DARK, glasses: true, moustache: true },
];

/** Head-and-shoulders portrait lit from the top-left, with a noir shadow band across the eyes. */
export function buildBust(look: Look = BASE): PixelBuffer {
  const b = new PixelBuffer(BUST_W, BUST_H);
  shade(b, 2, 32, 36, 28, look.coat, true);
  shade(b, 14, 32, 12, 10, SHIRT, false);
  b.rect(19, 34, 2, 11, look.tie);
  b.rect(18, 34, 4, 2, look.tie);
  shade(b, 15, 26, 10, 9, look.skin, false);
  shade(b, 10, 8, 20, 24, look.skin, true);
  if (look.hair) { shade(b, 8, 6, 24, 12, look.hair, true); shade(b, 7, 12, 5, 16, look.hair, false); shade(b, 28, 12, 5, 16, look.hair, false); }
  b.rect(11, 17, 18, 4, look.skin[0]);
  b.rect(14, 18, 3, 2, "#e5e5e5"); b.rect(23, 18, 3, 2, "#e5e5e5");
  b.rect(15, 18, 1, 2, INK); b.rect(24, 18, 1, 2, INK);
  if (look.glasses) { b.rect(13, 16, 6, 1, INK); b.rect(22, 16, 6, 1, INK); b.rect(13, 21, 6, 1, INK); b.rect(22, 21, 6, 1, INK); b.rect(19, 18, 3, 1, INK); }
  b.rect(19, 21, 2, 4, look.skin[1]);
  if (look.moustache) b.rect(15, 25, 10, 2, look.hair?.[0] ?? INK);
  b.rect(16, 28, 8, 1, look.skin[0]);
  if (look.hat && look.hatStyle === "fedora") {
    shade(b, 10, 1, 20, 12, look.hat, false);
    b.rect(10, 9, 20, 2, look.band);
    shade(b, 3, 10, 34, 5, look.hat, true);
    b.rect(10, 15, 20, 2, look.skin[0]);
  } else if (look.hat) {
    shade(b, 8, 4, 24, 9, look.hat, true);
    shade(b, 8, 11, 28, 3, look.hat, false);
    b.rect(10, 8, 20, 1, look.band);
  }
  return b;
}

/** Foreground silhouette of the detective's hat and shoulders (back to the camera), used as framing. */
export function buildSilhouette(): PixelBuffer {
  const b = new PixelBuffer(BUST_W, BUST_H);
  shade(b, 0, 28, 40, 40, [NIGHT[0], NIGHT[0], NIGHT[1], NIGHT[2]], true);
  shade(b, 10, 8, 20, 22, [NIGHT[0], NIGHT[1], NIGHT[1], NIGHT[2]], true);
  shade(b, 4, 12, 32, 5, [NIGHT[0], NIGHT[1], NIGHT[2], STEEL[1]], true);
  shade(b, 11, 1, 18, 12, [NIGHT[0], NIGHT[1], NIGHT[2], NIGHT[3]], false);
  return b;
}
