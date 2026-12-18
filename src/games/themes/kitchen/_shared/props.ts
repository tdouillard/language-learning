import { PixelBuffer, drawGrid, shade } from "../../../engine/pixelart";
import { FOOD_LEGEND } from "./food-sprites";
import { BAD, GOLD, GOOD, IRON, NAVY, PAPER, PLATE, RED, TEAL, WHITE, WOOD } from "./palette";

export type PropState = "idle" | "good" | "bad" | "active";

const STATE_RAMPS: Record<PropState, readonly string[]> = { idle: PAPER, good: GOOD, bad: BAD, active: GOLD };

/** Spice-jar glass tints: original colours per jar, picked deterministically from the item id. */
export const JAR_RAMPS: readonly (readonly string[])[] = [RED, GOLD, GOOD, IRON, WOOD, NAVY, TEAL, WHITE];

const LID_H = 6;
const LID_INSET = 3;
const LABEL_INSET = 3;

/** Spice jar: tinted body, dark lid and a paper label band. Buffer is (w+2) x (h+2) because of the outline. */
export function buildJar(w: number, h: number, ramp: readonly string[], labelH: number): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1 + LID_H - 2, w, h - LID_H + 2, ramp, false);
  shade(b, 1 + LID_INSET, 1, w - 2 * LID_INSET, LID_H, IRON, false);
  b.rect(1 + LID_INSET + 1, 2, w - 2 * LID_INSET - 2, 1, "#c8c8d4");
  shade(b, 1 + LABEL_INSET, 1 + LID_H + 2, w - 2 * LABEL_INSET, labelH, PAPER, false);
  return b;
}

/** Paper chip (word / syllable tile). */
export function buildChip(w: number, h: number, state: PropState): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, STATE_RAMPS[state], false);
  return b;
}

/** Spice drawer: wooden front, dark opening on top, a paper plaque and a coloured lip so bins differ beyond colour. */
export function buildDrawer(w: number, h: number, accent: readonly string[], state: PropState): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  const ramp = state === "good" ? GOOD : state === "bad" ? BAD : WOOD;
  shade(b, 1, 1, w, h, ramp, false);
  shade(b, 4, 4, w - 6, 7, ["#120d1c", "#2a1a0e"], false);
  shade(b, 1, h - 7, w, 6, accent, false);
  shade(b, 8, 14, w - 14, h - 24, PLATE, false);
  return b;
}

export function buildBoard(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, ["#8e5a2e", "#b07a3e", "#d29a56", "#e8b878"], false);
  b.rect(w - 8, 3, 3, 3, "#4a2a14");
  return b;
}

export function buildPan(r: number): PixelBuffer {
  const b = new PixelBuffer(r * 2 + 18, r * 2 + 2);
  shade(b, r * 2 - 2, r - 2, 18, 4, WOOD, false);
  shade(b, 1, 1, r * 2, r * 2, IRON, true);
  shade(b, 4, 4, r * 2 - 6, r * 2 - 6, ["#14141c", "#2a2a34"], true);
  return b;
}

export function buildPot(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w + 12, h + 2);
  shade(b, 7, 1, w, h, IRON, false);
  shade(b, 1, 5, 7, 4, IRON.slice(1, 3), true);
  shade(b, w + 6, 5, 6, 4, IRON.slice(1, 3), true);
  shade(b, 5, 1, w + 4, 4, IRON.slice(2), false);
  return b;
}

/** Recipe card with a red pin. */
export function buildCard(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, PAPER, false);
  for (let y = 12; y < h - 3; y += 9) b.rect(5, y, w - 8, 1, "#c8b890");
  shade(b, w >> 1, 0, 5, 5, RED, true);
  return b;
}

const KNIFE_GRID = [
  ".oooooooooo.oooo", "oSSSSSSSSsoTTTTo", "oSzzzzsssWoTbbTo", ".oWWWWWWWWoTTTTo", "..ooooooooo.oooo",
];

export const buildKnife = (): PixelBuffer => drawGrid(KNIFE_GRID, FOOD_LEGEND, 16, 5);

const SPARKLE_GRID = ["..y..", ".yly.", "ylzly", ".yly.", "..y.."];
export const buildSparkle = (): PixelBuffer => drawGrid(SPARKLE_GRID, FOOD_LEGEND, 5, 5);

/** Pixel plate that sits under an ingredient (shaded ellipse). */
export function buildPlateUnder(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, PLATE, true);
  return b;
}
