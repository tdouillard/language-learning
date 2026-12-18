import { PixelBuffer, drawGrid, shade } from "../../../engine/pixelart";

/** Neon-arcade ink: the theme's deepest navy (palette[0]). */
export const INK = "#0b0b1e";
export const WHITE = "#ffffff";

/** Shading ramps (dark -> light) extending the theme palette with a mid and a highlight step. */
export const CYAN = ["#063a52", "#00809c", "#00c4e0", "#b8f6ff"] as const;
export const MAGENTA = ["#4a0f48", "#a01f8f", "#ff2bd6", "#ffa0ee"] as const;
export const LIME = ["#0e4a0b", "#1f9e0b", "#39ff14", "#b6ff9e"] as const;
export const GOLD = ["#6b5a00", "#c9b800", "#fff200", "#fffbb0"] as const;
export const RED = ["#5a0f22", "#b3203f", "#ff3860", "#ff9aa8"] as const;
export const ORANGE = ["#6b3300", "#c25c00", "#ff9100", "#ffd08a"] as const;
export const VIOLET = ["#1b1b3a", "#2e2e6b", "#5b3fd1", "#9a84ff"] as const;
export const STEEL = ["#2b2b45", "#5a5a7a", "#8a8aa8", "#d8d8f0"] as const;
export const NIGHT = ["#0b0b1e", "#14142c", "#1b1b3a", "#262652"] as const;
export const NEON_ACCENTS = [CYAN, MAGENTA, LIME, ORANGE] as const;

export const NEON = { cyan: "#00e5ff", magenta: "#ff2bd6", lime: "#39ff14", yellow: "#fff200", red: "#ff3860" } as const;

type Ramp = readonly string[];

/** `shade` with the neon ink outline. */
export const shadeN = (b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: Ramp, ellipse = false, outline = INK): void =>
  shade(b, x, y, w, h, ramp, ellipse, outline);

/** Grid legend for hand-authored sprites: o outline, d/m/l/h ramp dark..light, e white, p ink. */
export const rampLegend = (ramp: Ramp): Record<string, string> => ({
  o: INK, d: ramp[0], m: ramp[1], l: ramp[2], h: ramp[3], e: WHITE, p: INK,
});

/** Shaded outlined panel; the buffer is (w+2) x (h+2) so the outline fits. */
export function buildPanel(w: number, h: number, ramp: Ramp, outline = INK): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, ramp, false, outline);
  return b;
}

export type PlateState = "idle" | "good" | "bad";
const PLATES: Record<PlateState, { ramp: Ramp; edge: string }> = {
  idle: { ramp: ["#101030", "#17173a", "#1f1f4c", "#2a2a62"], edge: NEON.cyan },
  good: { ramp: ["#0a3a0a", "#10600a", "#198a0c", "#22a812"], edge: NEON.lime },
  bad: { ramp: ["#3c0c1c", "#5e1228", "#7e1a38", "#9a2248"], edge: NEON.red },
};

/** Answer plate: dark glass with a neon edge (cyan / green / red by state). */
export const buildPlate = (w: number, h: number, state: PlateState): PixelBuffer =>
  buildPanel(w, h, PLATES[state].ramp, PLATES[state].edge);

export function buildHudStrip(width: number, hud: number): PixelBuffer {
  const b = new PixelBuffer(width, hud + 1);
  b.rect(0, 0, width, hud, "#0b0b1e");
  b.rect(0, hud, width, 1, "#2e2e6b");
  return b;
}

const HEART_ROWS = ["..oo.oo..", ".ohhohrro", "ohhrrrrro", "orrrrrrdo", ".orrrrdo.", "..ordro..", "...odo..."];
const HEART_LEGEND = { o: INK, h: "#ff9aa8", r: "#ff3860", d: "#b3203f" };
export const buildHeart = (): PixelBuffer => drawGrid(HEART_ROWS, HEART_LEGEND, 9, 8);

/** Tiny pixel digit-badge background used for option numbers. */
export const buildBadge = (size: number): PixelBuffer => buildPanel(size, size, NIGHT);
