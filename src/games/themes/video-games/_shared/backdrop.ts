import { PixelBuffer, bayer, clampIndex, dithered } from "../../../engine/pixelart";
import { INK } from "./art";

type Ramp = readonly string[];
const HASH_A = 0x9e3779b9;
const HASH_B = 0x85ebca6b;
const HASH_C = 0xc2b2ae35;
const UINT = 4294967296;

/** Deterministic noise in [0, 1) so pre-rendered art is identical on every run. */
export function hash(n: number): number {
  let x = Math.imul(n ^ HASH_A, HASH_B);
  x ^= x >>> 13;
  x = Math.imul(x, HASH_C);
  return ((x ^ (x >>> 16)) >>> 0) / UINT;
}

/** Fill rows [y0, y1) with a dithered vertical gradient from `ramp[0]` (top) to its last colour (bottom). */
export function fillGradient(b: PixelBuffer, y0: number, y1: number, ramp: Ramp, strength = 1.2): void {
  for (let y = y0; y < y1; y++) for (let x = 0; x < b.width; x++) b.set(x, y, dithered((y - y0) / (y1 - y0), ramp, x, y, strength));
}

const STAR_BRIGHT_EVERY = 5;

/** Transparent tile of stars (1px, some with a cross); tiles seamlessly in both axes. */
export function buildStarTile(w: number, h: number, seed: number, count: number, colors: Ramp): PixelBuffer {
  const b = new PixelBuffer(w, h);
  for (let i = 0; i < count; i++) {
    const x = 1 + Math.floor(hash(seed + i * 2) * (w - 2));
    const y = 1 + Math.floor(hash(seed + i * 2 + 1) * (h - 2));
    const c = colors[i % colors.length];
    b.set(x, y, c);
    if (i % STAR_BRIGHT_EVERY === 0) { b.set(x - 1, y, c); b.set(x + 1, y, c); b.set(x, y - 1, c); b.set(x, y + 1, c); b.set(x, y, "#ffffff"); }
  }
  return b;
}

/** Soft dithered cloud patches (value noise from summed sines); `ramp` goes transparent-ish dark -> bright. */
export function buildNebula(w: number, h: number, seed: number, ramp: Ramp, threshold: number): PixelBuffer {
  const b = new PixelBuffer(w, h);
  const p = hash(seed) * Math.PI * 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = (Math.sin(x * 0.045 + p) + Math.sin(y * 0.06 + p * 2) + Math.sin((x + y) * 0.03 + p * 3) + Math.sin(Math.hypot(x - w / 2, y - h / 2) * 0.05)) / 4 * 0.5 + 0.5;
    const t = (v - threshold) / (1 - threshold);
    if (t > 0) { const i = clampIndex(t * ramp.length + bayer(x, y) * 0.9, ramp.length); if (t * ramp.length + bayer(x, y) * 0.9 > 0.3) b.set(x, y, ramp[i]); }
  }
  return b;
}

const WINDOW_STEP = 3;
const MIN_BUILDING_W = 10;
const BUILDING_W_VAR = 14;

/** Wrap-around skyline silhouette with lit windows and a neon roof line; exactly `w` wide so it tiles. */
export function buildSkyline(w: number, h: number, seed: number, body: Ramp, neon: string, glow: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(w, h);
  let x = 0;
  for (let i = 0; x < w; i++) {
    const remain = w - x;
    let bw = MIN_BUILDING_W + Math.floor(hash(seed + i) * BUILDING_W_VAR);
    if (remain - bw < MIN_BUILDING_W) bw = remain;
    const bh = Math.floor(h * (0.35 + hash(seed + i + 500) * 0.6));
    const top = h - bh;
    for (let yy = top; yy < h; yy++) for (let xx = 0; xx < bw; xx++) {
      const shade = clampIndex((xx / bw) * 1.2 + (1 - (yy - top) / bh) * 0.2 + bayer(x + xx, yy) * 0.6, body.length);
      b.set(x + xx, yy, body[body.length - 1 - shade] ?? body[0]);
    }
    b.rect(x, top, bw, 1, neon);
    b.rect(x, top - 1, 1, 1, INK);
    for (let wy = top + 3; wy < h - 2; wy += WINDOW_STEP) for (let wx = x + 2; wx < x + bw - 2; wx += WINDOW_STEP) {
      if (hash(seed * 7 + wx * 31 + wy * 17) > 0.62) b.set(wx, wy, glow[Math.floor(hash(wx + wy * 3) * glow.length)]);
    }
    x += bw;
  }
  return b;
}

const SUN_BAND_FROM = 0.5;
const SUN_BAND_STEP = 4;

/** Retro striped sun: dithered orange -> magenta disc cut by growing horizontal gaps in its lower half. */
export function buildSun(d: number, ramp: Ramp): PixelBuffer {
  const b = new PixelBuffer(d, d);
  const r = d / 2;
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    if (Math.hypot(x + 0.5 - r, y + 0.5 - r) > r) continue;
    const t = y / d;
    const gap = t > SUN_BAND_FROM && (y % SUN_BAND_STEP) < Math.floor((t - SUN_BAND_FROM) * SUN_BAND_STEP * 2);
    if (!gap) b.set(x, y, dithered(1 - t, ramp, x, y, 1));
  }
  return b;
}

const GRID_ROWS = 7;
const GRID_COLS = 9;

/** Perspective neon grid floor below `horizon`: dark dithered base, converging verticals, receding rows. */
export function buildGridFloor(w: number, h: number, horizon: number, base: Ramp, line: string): PixelBuffer {
  const b = new PixelBuffer(w, h);
  const span = h - horizon;
  fillGradient(b, horizon, h, base, 1);
  b.rect(0, horizon, w, 1, line);
  for (let j = 1; j <= GRID_ROWS; j++) b.rect(0, horizon + Math.round(span * (j / GRID_ROWS) ** 2), w, 1, line);
  for (let k = -GRID_COLS; k <= GRID_COLS; k++) {
    for (let y = horizon + 1; y < h; y++) {
      const f = (y - horizon) / span;
      b.set(Math.round(w / 2 + k * (w / GRID_COLS) * f * 1.4), y, line);
    }
  }
  return b;
}
