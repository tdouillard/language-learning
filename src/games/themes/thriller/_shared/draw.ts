import type { Pen } from "../../../engine/pixel";
import { PixelBuffer, drawGrid } from "../../../engine/pixelart";
import { INK, MARK_BAD, MARK_OK } from "./palette";

export interface Rect { x: number; y: number; w: number; h: number }

/** Bresenham integer line (inclusive endpoints). */
export function linePoints(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const out: [number, number][] = [];
  let x = Math.round(x0), y = Math.round(y0);
  const ex = Math.round(x1), ey = Math.round(y1);
  const dx = Math.abs(ex - x), dy = -Math.abs(ey - y);
  const sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    out.push([x, y]);
    if (x === ex && y === ey) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return out;
}

/** Sagging cable between two points as a polyline (parabolic droop). */
export function catenary(x0: number, y0: number, x1: number, y1: number, sag: number, steps: number): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * sag] as [number, number];
  });
}

/** Draw a polyline `thickness` px thick with a dark outline and a highlight row (pre-rendered, not per frame). */
export function strokePath(b: PixelBuffer, pts: readonly (readonly [number, number])[], ramp: readonly string[], thickness: number): void {
  const cells: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) cells.push(...linePoints(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  for (const [x, y] of cells) for (let j = -1; j <= thickness; j++) b.set(x, y + j, INK);
  for (const [x, y] of cells) for (let j = 0; j < thickness; j++) b.set(x, y + j, ramp[Math.min(ramp.length - 1, j === 0 ? ramp.length - 1 : j === thickness - 1 ? 1 : 2)]);
}

const DIGITS: Record<string, readonly string[]> = {
  0: ["###", "#.#", "#.#", "#.#", "###"], 1: [".#.", "##.", ".#.", ".#.", "###"], 2: ["###", "..#", "###", "#..", "###"],
  3: ["###", "..#", "###", "..#", "###"], 4: ["#.#", "#.#", "###", "..#", "..#"], 5: ["###", "#..", "###", "..#", "###"],
  6: ["###", "#..", "###", "#.#", "###"], 7: ["###", "..#", "..#", "..#", "..#"], 8: ["###", "#.#", "###", "#.#", "###"],
  9: ["###", "#.#", "###", "..#", "###"],
};
export const DIGIT_W = 3;
export const DIGIT_H = 5;

/** Stamp a number with a hand-made 3x5 pixel font (no text rendering, so it stays crisp). */
export function stampDigits(b: PixelBuffer, str: string, x: number, y: number, color: string, scale = 1): void {
  [...str].forEach((ch, k) => {
    const rows = DIGITS[ch];
    if (!rows) return;
    rows.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === "#") b.rect(x + (k * (DIGIT_W + 1) + i) * scale, y + j * scale, scale, scale, color);
    }));
  });
}

export const ICON_LEGEND = { o: INK, b: "#ffb347", d: "#8a4b0f", r: "#b3202f", h: "#ff9a8a", w: "#e5e5e5", s: "#7a7f8c", k: "#05070d" } as const;
export const ARROW_UP = ["...o...", "..obo..", ".obbbo.", "obbbbbo", "ooooooo"];
export const ARROW_DOWN = ["ooooooo", "obbbbbo", ".obbbo.", "..obo..", "...o..."];
export const LOCK = ["...oooo...", "..osssso..", "..os..so..", "..os..so..", ".oooooooo.", ".obbbbbbdo", ".obbkkbbdo", ".obbkkbbdo", ".obbbkbbdo", ".obbbkbbdo", ".oddddddo."];
export const PIN = [".ooo.", "orrro", "orhro", ".ooo.", "..o.."];
export const HEART_GRID = ["..oo.oo..", ".orrorrro", "orhrrrrro", "orrrrrrro", ".orrrrro.", "..orrro..", "...ooo.."];
export const icon = (rows: readonly string[]): PixelBuffer => drawGrid(rows, ICON_LEGEND);

/** Pixel check / cross so correctness never depends on colour alone. */
const CHECK: readonly (readonly [number, number])[] = [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]];
const CROSS: readonly (readonly [number, number])[] = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [4, 0], [3, 1], [1, 3], [0, 4]];
export const MARK_W = 9;
export const MARK_H = 7;

export function drawMark(pen: Pen, ok: boolean, x: number, y: number, scale: number): void {
  pen.rect(INK, x - scale, y - scale, MARK_W * scale, MARK_H * scale, 0.75);
  for (const [dx, dy] of ok ? CHECK : CROSS) pen.rect(ok ? MARK_OK : MARK_BAD, x + dx * scale, y + dy * scale, scale, scale);
}

/** 1px outline (keyboard focus ring). */
export function drawFocus(pen: Pen, r: Rect, color: string, pad = 1): void {
  const x = r.x - pad, y = r.y - pad, w = r.w + 2 * pad, h = r.h + 2 * pad;
  pen.rect(color, x, y, w, 1); pen.rect(color, x, y + h - 1, w, 1);
  pen.rect(color, x, y, 1, h); pen.rect(color, x + w - 1, y, 1, h);
}

/** Horizontal progress bar (fill only; the frame is pre-rendered). */
export function drawBar(pen: Pen, x: number, y: number, w: number, h: number, fraction: number, low: boolean): void {
  const fill = Math.round(w * Math.min(1, Math.max(0, fraction)));
  pen.rect(low ? "#e63946" : "#ffb347", x, y, fill, h);
  pen.rect("#ffffff", x, y, fill, 1, 0.33);
}
