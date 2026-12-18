import { PixelBuffer, bayer, clampIndex, dithered, drawGrid } from "../../../engine/pixelart";
import { GLYPH_H, drawGlyphs, glyphWidth } from "./glyphs";
import { C, MOOD_RAMP, RAMP } from "./palette";
import type { Mood } from "./palette";
import { burstPoints, ellipse, fillShape, polygon, rrect, union } from "./shapes";

const DOT_SPACING = 4;
const DOT_MAX = 0.72;

/** Halftone dots (comic print look): `density(x, y)` in 0..1 sets the dot size; staggered rows. */
export function halftone(b: PixelBuffer, x: number, y: number, w: number, h: number, color: string, density: (x: number, y: number) => number, spacing = DOT_SPACING): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const row = Math.floor(j / spacing);
    const lx = ((i + (row & 1) * (spacing / 2)) % spacing) - spacing / 2 + 0.5;
    const ly = (j % spacing) - spacing / 2 + 0.5;
    const r = density(i, j) * spacing * DOT_MAX;
    if (lx * lx + ly * ly <= r * r) b.set(i, j, color);
  }
}

/** Comic sunburst: alternate sectors get a checker-dithered tint. */
export function rays(b: PixelBuffer, cx: number, cy: number, sectors: number, y0: number, color: string): void {
  for (let y = y0; y < b.height; y++) for (let x = 0; x < b.width; x++) {
    const a = Math.atan2(y - cy, x - cx) + Math.PI;
    const sector = Math.floor((a / (Math.PI * 2)) * sectors * 2);
    if (sector % 2 === 0 && (x + y) % 2 === 0) b.set(x, y, color);
  }
}

export interface SkyOptions { ramp: readonly string[]; dot: string; ray?: string; burstX?: number; burstY?: number }

/** Dithered vertical sky from `top` down, halftone dots thickening towards the bottom, optional sunburst. */
export function buildSky(w: number, h: number, top: number, o: SkyOptions): PixelBuffer {
  const b = new PixelBuffer(w, h);
  for (let y = top; y < h; y++) for (let x = 0; x < w; x++) b.set(x, y, dithered((y - top) / (h - top), o.ramp, x, y, 1.1));
  if (o.ray) rays(b, o.burstX ?? w / 2, o.burstY ?? h / 2, 14, top, o.ray);
  halftone(b, 0, top, w, h - top, o.dot, (_x, y) => Math.max(0, ((y - top) / (h - top)) * 1.15 - 0.2));
  return b;
}

const WINDOW_LIT = 0.38;

/** City silhouette: shaded towers with lit windows, standing on `groundY`. */
export function drawSkyline(b: PixelBuffer, groundY: number, ramp: readonly string[], minH: number, spanH: number, seed: number): void {
  let x = -4;
  for (let n = 0; x < b.width; n++) {
    const bw = 16 + ((n * 7 + seed) % 13);
    const bh = minH + ((n * 37 + seed * 11) % spanH);
    fillShape(b, x, groundY - bh, bw, bh, (i, j) => i >= 0 && j >= 0 && i < bw && j < bh, ramp, { outline: 1 });
    for (let wy = groundY - bh + 4; wy < groundY - 6; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) {
      const lit = ((wx * 31 + wy * 17 + seed) % 100) / 100 < WINDOW_LIT;
      b.rect(wx, wy, 3, 4, lit ? C.yellow : C.ink);
    }
    x += bw + 1;
  }
}

/** Street / floor: ink strip with a dashed highlight and halftone grit. */
export function drawGround(b: PixelBuffer, y: number, ramp: readonly string[]): void {
  for (let j = y; j < b.height; j++) for (let i = 0; i < b.width; i++) b.set(i, j, j === y ? C.ink : dithered((j - y) / (b.height - y), ramp, i, j));
  for (let i = 0; i < b.width; i += 12) b.rect(i, y + 3, 6, 1, C.lgrey);
}

/** Panel border: thick ink frame around the play area (below the HUD). */
export function drawFrame(b: PixelBuffer, top: number, thick: number): void {
  b.rect(0, top, b.width, thick, C.ink);
  b.rect(0, b.height - thick, b.width, thick, C.ink);
  b.rect(0, top, thick, b.height - top, C.ink);
  b.rect(b.width - thick, top, thick, b.height - top, C.ink);
  b.rect(thick, top + thick, b.width - 2 * thick, 1, C.white);
}

const BUBBLE_RAMP: Record<Mood, readonly string[]> = {
  idle: RAMP.paper,
  good: ["#8fd39a", "#c8f0cd", "#e6fae8", C.white],
  bad: ["#e8908a", "#ffc9c2", "#ffe3df", C.white],
};
const BUBBLE_R = 4;
const TAIL_H = 7;
const TAIL_W = 9;

export interface BubbleSpec { w: number; h: number; mood: Mood; tailX: number; tail: "up" | "down" | "none" }

/** Speech balloon: rounded, dithered, bold ink outline, optional tail. Buffer includes a 2px outline margin. */
export function buildBubble(s: BubbleSpec): PixelBuffer {
  const m = 2;
  const th = s.tail === "none" ? 0 : TAIL_H;
  const b = new PixelBuffer(s.w + 2 * m, s.h + th + 2 * m);
  const body = rrect(s.w, s.h, BUBBLE_R);
  const tx = s.tailX;
  const down: [number, number][] = [[tx, s.h - 1], [tx + TAIL_W, s.h - 1], [tx + 1, s.h + th], [tx - 1, s.h - 1]];
  const up: [number, number][] = [[tx, 1], [tx + TAIL_W, 1], [tx + 1, -th], [tx - 1, 1]];
  const tail = s.tail === "down" ? polygon(down) : s.tail === "up" ? polygon(up) : () => false;
  const shape = union(body, tail);
  fillShape(b, m, m, s.w, s.h + th, (i, j) => shape(i, s.tail === "up" ? j - th : j), BUBBLE_RAMP[s.mood], { outline: 2, dither: 0.8 });
  return b;
}

/** Comic button / card / chip with a hard drop shadow; `ramp` tints it. Buffer is (w+3) x (h+3). */
export function buildBox(w: number, h: number, ramp: readonly string[], shadow = true): PixelBuffer {
  const b = new PixelBuffer(w + 3, h + 3);
  const inside = rrect(w, h, 2);
  if (shadow) fillShape(b, 3, 3, w, h, inside, [C.ink], { outline: 0 });
  fillShape(b, 1, 1, w, h, inside, ramp, { outline: 1 });
  return b;
}

export const boxFor = (w: number, h: number, mood: Mood, shadow = true): PixelBuffer => buildBox(w, h, MOOD_RAMP[mood], shadow);

export function buildHudStrip(width: number, hud: number): PixelBuffer {
  const b = new PixelBuffer(width, hud + 1);
  b.rect(0, 0, width, hud, C.ink);
  halftone(b, 0, 0, width, hud, C.dblue, (x) => 0.5 + 0.5 * Math.sin(x / 9), 3);
  b.rect(0, hud, width, 1, C.yellow);
  return b;
}

export const HEART_GRID = ["..oo.oo..", ".orrorrro", "orhrrrrro", "orrrrrrro", ".orrrrro.", "..orrro..", "...ooo.."];
export const buildHeart = (): PixelBuffer => drawGrid(HEART_GRID, { o: C.ink, r: C.red, h: C.pink }, 9, 8);

const POP_PAD = 7;
const POP_GLYPH_SCALE = 2;
const POP_SPIKES = 9;

/** Onomatopoeia burst (POW!, ZAP!...): spiky star, dithered, ink outline, pixel-font word. */
export function buildPop(word: string, ok: boolean): PixelBuffer {
  const tw = glyphWidth(word, POP_GLYPH_SCALE);
  const w = tw + POP_PAD * 4;
  const h = GLYPH_H * POP_GLYPH_SCALE + POP_PAD * 4;
  const b = new PixelBuffer(w + 4, h + 4);
  fillShape(b, 2, 2, w, h, polygon(burstPoints(w, h, POP_SPIKES, 0.62, ok ? 0 : 0.35)), ok ? RAMP.yellow : RAMP.red, { outline: 2 });
  const lx = 2 + Math.round((w - tw) / 2);
  const ly = 2 + Math.round((h - GLYPH_H * POP_GLYPH_SCALE) / 2);
  drawGlyphs(b, word, lx + 1, ly + 1, POP_GLYPH_SCALE, ok ? C.dred : C.ink);
  drawGlyphs(b, word, lx, ly, POP_GLYPH_SCALE, ok ? C.red : C.white);
  return b;
}

/** Round badge for answer numbers (keyboard hint). */
export function buildBadge(size: number): PixelBuffer {
  const b = new PixelBuffer(size + 2, size + 2);
  fillShape(b, 1, 1, size, size, ellipse(size, size), RAMP.yellow, { outline: 1 });
  return b;
}

/** Dithered ink-pot style gradient used behind cards/bins (0 = dark side). */
export const toneAt = (ramp: readonly string[], t: number, x: number, y: number): string => ramp[clampIndex(t * ramp.length + bayer(x, y), ramp.length)];
