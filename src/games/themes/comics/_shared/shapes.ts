import { LIGHT, bayer, clampIndex } from "../../../engine/pixelart";
import type { PixelBuffer } from "../../../engine/pixelart";
import { C } from "./palette";

/** Point-in-shape test in the shape's local box (0..w, 0..h). */
export type Inside = (i: number, j: number) => boolean;

export const rect = (w: number, h: number): Inside => (i, j) => i >= 0 && j >= 0 && i < w && j < h;

/** Rectangle with corners cut by a pixel radius (comic panel / balloon). */
export function rrect(w: number, h: number, r: number): Inside {
  return (i, j) => {
    if (i < 0 || j < 0 || i >= w || j >= h) return false;
    const cx = i < r ? r - i - 0.5 : i >= w - r ? i - (w - r) + 0.5 : 0;
    const cy = j < r ? r - j - 0.5 : j >= h - r ? j - (h - r) + 0.5 : 0;
    return cx * cx + cy * cy <= r * r;
  };
}

export function ellipse(w: number, h: number): Inside {
  return (i, j) => {
    const nx = ((i + 0.5) / w) * 2 - 1;
    const ny = ((j + 0.5) / h) * 2 - 1;
    return nx * nx + ny * ny <= 1;
  };
}

export const union = (...parts: Inside[]): Inside => (i, j) => parts.some((p) => p(i, j));

/** Even-odd polygon test. */
export function polygon(points: readonly (readonly [number, number])[]): Inside {
  return (i, j) => {
    const px = i + 0.5;
    const py = j + 0.5;
    let inside = false;
    for (let a = 0, b = points.length - 1; a < points.length; b = a++) {
      const [ax, ay] = points[a];
      const [bx, by] = points[b];
      if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  };
}

/** `n`-pointed comic burst around the box centre; `inner` is the valley radius as a fraction of the outer one. */
export function burstPoints(w: number, h: number, n: number, inner: number, phase = 0): [number, number][] {
  return Array.from({ length: n * 2 }, (_, k) => {
    const a = (k / (n * 2)) * Math.PI * 2 + phase;
    const r = k % 2 === 0 ? 1 : inner;
    return [w / 2 + (Math.cos(a) * r * w) / 2, h / 2 + (Math.sin(a) * r * h) / 2] as [number, number];
  });
}

export interface ShapeOptions {
  /** Bold ink outline thickness in pixels (outside the box). */
  outline?: number;
  outlineColor?: string;
  /** Dither strength; 1 = classic Bayer, 0 = flat banding. */
  dither?: number;
}

/**
 * Shaded + dithered + outlined fill of any `inside` shape, lit from the top-left, drawn at (x, y).
 * The outline grows outwards by `outline` px, so the buffer needs that margin.
 */
export function fillShape(buf: PixelBuffer, x: number, y: number, w: number, h: number, inside: Inside, ramp: readonly string[], o: ShapeOptions = {}): void {
  const t = o.outline ?? 1;
  const strength = o.dither ?? 1;
  const nearInside = (i: number, j: number): boolean => {
    for (let dj = -t; dj <= t; dj++) for (let di = -t; di <= t; di++) if (Math.abs(di) + Math.abs(dj) <= t && inside(i + di, j + dj)) return true;
    return false;
  };
  for (let j = -t; j < h + t; j++) for (let i = -t; i < w + t; i++) {
    if (inside(i, j)) {
      const nx = ((i + 0.5) / w) * 2 - 1;
      const ny = ((j + 0.5) / h) * 2 - 1;
      const v = (LIGHT.base - LIGHT.x * nx - LIGHT.y * ny) * ramp.length + bayer(x + i, y + j) * strength;
      buf.set(x + i, y + j, ramp[clampIndex(v, ramp.length)]);
    } else if (t > 0 && nearInside(i, j)) {
      buf.set(x + i, y + j, o.outlineColor ?? C.ink);
    }
  }
}
