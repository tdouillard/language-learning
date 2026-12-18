import { PixelBuffer, shade } from "../../../engine/pixelart";
import { BROW, GOLD, GOOD, INK, NAVY, RED, SKIN, TEAL, WHITE } from "./palette";

export type CookKind = "chef" | "granny" | "merchant" | "baker";
export type Mood = "idle" | "happy" | "sad";

export const COOK_W = 36;
export const COOK_H = 50;

const HAIR_GREY = ["#6a6a78", "#9a9aaa", "#c8c8d4", "#e8e8f0"];
const FLOUR = "#fffbee";
const MOUTHS: Record<Mood, readonly (readonly [number, number, number])[]> = {
  idle: [[16, 24, 4]],
  happy: [[15, 23, 1], [16, 24, 4], [20, 23, 1]],
  sad: [[15, 25, 1], [16, 24, 4], [20, 25, 1]],
};

interface Outfit { body: readonly string[]; trim: readonly string[] }
const OUTFITS: Record<CookKind, Outfit> = {
  chef: { body: WHITE, trim: RED },
  granny: { body: GOOD, trim: WHITE },
  merchant: { body: NAVY, trim: GOLD },
  baker: { body: TEAL, trim: WHITE },
};

function hat(b: PixelBuffer, kind: CookKind): void {
  if (kind === "chef") {
    shade(b, 6, 4, 11, 9, WHITE, true); shade(b, 19, 4, 11, 9, WHITE, true);
    shade(b, 11, 0, 14, 10, WHITE, true); shade(b, 9, 10, 18, 4, WHITE, false);
  } else if (kind === "granny") {
    shade(b, 14, 0, 9, 8, HAIR_GREY, true); shade(b, 8, 5, 20, 9, HAIR_GREY, true);
  } else if (kind === "merchant") {
    shade(b, 7, 4, 22, 11, RED, true); shade(b, 21, 0, 9, 8, RED, true); b.rect(17, 8, 3, 3, "#6fd0c0");
  } else {
    shade(b, 8, 6, 20, 8, TEAL, true); shade(b, 27, 9, 7, 4, TEAL, false);
    [[13, 19], [22, 21], [19, 14]].forEach(([x, y]) => b.rect(x, y, 1, 1, FLOUR));
  }
}

function face(b: PixelBuffer, kind: CookKind, mood: Mood): void {
  b.rect(14, 18, 2, 3, INK); b.rect(21, 18, 2, 3, INK);
  b.rect(13, 16, 4, 1, kind === "granny" ? "#9a9aaa" : BROW); b.rect(20, 16, 4, 1, kind === "granny" ? "#9a9aaa" : BROW);
  if (kind === "granny") { b.rect(12, 17, 6, 1, INK); b.rect(12, 21, 6, 1, INK); b.rect(19, 17, 6, 1, INK); b.rect(19, 21, 6, 1, INK); }
  if (kind === "chef") b.rect(13, 22, 11, 2, BROW);
  if (kind === "merchant") b.rect(15, 26, 7, 2, BROW);
  for (const [x, y, w] of MOUTHS[mood]) b.rect(x, y, w, 1, kind === "chef" ? "#f8cfa8" : INK);
  if (mood === "sad") b.rect(24, 21, 1, 3, "#7ec0ee"); // tear drop: the mood never relies on the mouth alone
}

/** Original cooks (one per game): shaded, outlined, built from the same ramps as the scenery. */
export function buildCook(kind: CookKind, mood: Mood): PixelBuffer {
  const b = new PixelBuffer(COOK_W, COOK_H);
  const { body, trim } = OUTFITS[kind];
  shade(b, 1, 30, 8, 16, body, true); shade(b, 27, 30, 8, 16, body, true);
  shade(b, 5, 28, 26, 22, body, false);
  shade(b, 12, 27, 12, 4, trim, false);
  shade(b, 1, 42, 7, 6, SKIN, true); shade(b, 28, 42, 7, 6, SKIN, true);
  shade(b, 9, 10, 18, 19, SKIN, true);
  hat(b, kind);
  face(b, kind, mood);
  return b;
}
