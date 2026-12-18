import { PixelBuffer, bayer, clampIndex, dithered, shade } from "../../../engine/pixelart";
import { GRAIN, IRON, TILE, WOOD } from "./palette";

const PLANK_W = 20;
const SEAM = "#2a170a";
const GROUT = "#8a7a5c";
const TILE_W = 12;
const TILE_H = 9;
const BAND_H = 30;
const LIGHT_PIXEL = "#ffc46e2b";
const LIGHT_CUTOFF = 0.4;
const COUNTER_LIP = 3;
const COUNTER_EDGE = 5;
const COUNTER_BOARD_W = 40;

export interface WorldShape { width: number; height: number; hud: number; counterTop: number }

/** Warm wall: dark vertical planks above, a shaded cream tile splashback just over the counter. */
export function buildWall(s: WorldShape, tint: readonly string[] = WOOD): PixelBuffer {
  const b = new PixelBuffer(s.width, s.height);
  const bandTop = s.counterTop - BAND_H;
  for (let y = s.hud; y < s.counterTop + 2; y++) for (let x = 0; x < s.width; x++) {
    if (y >= bandTop) {
      const lx = x % TILE_W;
      const ly = (y - bandTop) % TILE_H;
      if (lx === TILE_W - 1 || ly === TILE_H - 1) { b.set(x, y, GROUT); continue; }
      const t = ly < 2 || lx < 1 ? 3.2 : ly < 5 ? 2.2 : 1.4;
      b.set(x, y, dithered(t / TILE.length, TILE, x, y, 0.9));
      continue;
    }
    if (x % PLANK_W === PLANK_W - 1) { b.set(x, y, SEAM); continue; }
    const v = Math.sin(y * 0.11 + Math.sin(x * 0.9 + Math.trunc(x / PLANK_W) * 3.1) * 0.8 + Math.trunc(x / PLANK_W) * 1.7) * 0.5 + 0.5;
    b.set(x, y, tint[clampIndex(v * 2.2 + (x % PLANK_W < 3 ? 0.5 : 0) + bayer(x, y) * 0.8, 3)]);
  }
  b.rect(0, bandTop - 1, s.width, 1, SEAM);
  return b;
}

/** Wood-grain counter, drawn in front of the characters. */
export function buildCounter(s: WorldShape): PixelBuffer {
  const b = new PixelBuffer(s.width, s.height);
  const ct = s.counterTop;
  for (let y = ct; y < s.height; y++) for (let x = 0; x < s.width; x++) {
    const v = Math.sin(x * 0.07 + Math.sin(y * 0.8) * 0.7 + Math.trunc(x / COUNTER_BOARD_W) * 2.3) * 0.5 + 0.5;
    const c = y < ct + COUNTER_LIP ? "#d29a56" : y < ct + COUNTER_EDGE ? "#4a2a14" : x % COUNTER_BOARD_W === 0 ? "#2a170a"
      : GRAIN[clampIndex(v * 3 + ((y - ct) / s.height) * 0.6 + bayer(x, y) * 0.8, GRAIN.length)];
    b.set(x, y, c);
  }
  return b;
}

/** Warm lamp light as a dithered overlay (no smooth alpha wash). */
export function buildLight(s: WorldShape, lampX: number, lampY: number, reach: number): PixelBuffer {
  const b = new PixelBuffer(s.width, s.height);
  for (let y = s.hud; y < s.height; y++) for (let x = 0; x < s.width; x++) {
    const lv = 1 - Math.hypot(x - lampX, y - lampY) / reach;
    if (lv > 0 && lv + bayer(x, y) * 0.5 > LIGHT_CUTOFF) b.set(x, y, LIGHT_PIXEL);
  }
  return b;
}

/** Hanging lamp: cord plus a shaded brass shade; returns a buffer anchored at the cord top. */
export function buildLamp(cord: number): PixelBuffer {
  const b = new PixelBuffer(28, cord + 14);
  b.rect(13, 0, 2, cord, "#160c10");
  shade(b, 1, cord, 26, 12, ["#7a4a1a", "#b87820", "#e8a030", "#ffd166"], true);
  b.rect(10, cord + 9, 8, 3, "#fff6d8");
  return b;
}

export function buildPanel(w: number, h: number, ramp: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, ramp, false);
  return b;
}

export function buildBadge(size: number): PixelBuffer {
  const b = new PixelBuffer(size + 2, size + 2);
  shade(b, 1, 1, size, size, ["#2a1a0e", "#3a2412"], true);
  return b;
}

export function buildHudStrip(width: number, hud: number): PixelBuffer {
  const b = new PixelBuffer(width, hud + 1);
  b.rect(0, 0, width, hud, "#120d1c");
  b.rect(0, hud, width, 1, "#2a1a0e");
  return b;
}

/** Wall shelf: a plank with two brackets. */
export function buildShelf(w: number): PixelBuffer {
  const b = new PixelBuffer(w + 2, 12);
  shade(b, 1, 1, w, 4, WOOD, false);
  [4, w - 8].forEach((x) => shade(b, x, 6, 4, 4, IRON, false));
  return b;
}
