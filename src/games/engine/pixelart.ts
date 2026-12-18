/**
 * Pure (DOM-free) pixel-art toolkit: RGBA buffers, ordered Bayer dithering, 1px-outlined shaded shapes
 * lit from the top-left, and character-grid sprites. Everything is rendered once into a PixelBuffer
 * and turned into a texture by `pixeltexture.ts`; never redraw these per frame.
 */
export type Rgba = readonly [number, number, number, number];

const HEX_RGB = 6;
const HEX_RGBA = 8;
const BYTE = 255;

/** `#rrggbb` or `#rrggbbaa`. */
export function parseColor(color: string): Rgba {
  const h = color.replace("#", "");
  if (h.length !== HEX_RGB && h.length !== HEX_RGBA) throw new Error(`Bad colour: ${color}`);
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === HEX_RGBA ? n(6) : BYTE];
}

/** 4x4 ordered-dither matrix. */
export const BAYER4: readonly (readonly number[])[] = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const BAYER_LEVELS = 16;

/** Threshold offset in [-0.5, 0.4375) for pixel (x, y). */
export const bayer = (x: number, y: number): number => BAYER4[y & 3][x & 3] / BAYER_LEVELS - 0.5;

/** Truncate and clamp to a valid index of an `n`-entry ramp. */
export const clampIndex = (t: number, n: number): number => Math.max(0, Math.min(n - 1, Math.trunc(t)));

export class PixelBuffer {
  readonly data: Uint8ClampedArray;

  constructor(readonly width: number, readonly height: number) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.width && y < this.height; }

  set(x: number, y: number, color: string | Rgba): void {
    x = Math.trunc(x); y = Math.trunc(y);
    if (!this.inside(x, y)) return;
    const [r, g, b, a] = typeof color === "string" ? parseColor(color) : color;
    this.data.set([r, g, b, a], (y * this.width + x) * 4);
  }

  get(x: number, y: number): Rgba {
    if (!this.inside(x, y)) return [0, 0, 0, 0];
    const i = (y * this.width + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  rect(x: number, y: number, w: number, h: number, color: string | Rgba): void {
    const c = typeof color === "string" ? parseColor(color) : color;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  /** Copy the non-transparent pixels of `src` at (x, y). */
  blit(src: PixelBuffer, x: number, y: number): void {
    for (let j = 0; j < src.height; j++) for (let i = 0; i < src.width; i++) {
      const p = src.get(i, j);
      if (p[3] > 0) this.set(x + i, y + j, p);
    }
  }

  opaqueCount(): number {
    let n = 0;
    for (let i = 3; i < this.data.length; i += 4) if (this.data[i] > 0) n++;
    return n;
  }
}

/** Light direction weights (from the top-left) and base brightness for `shade`. */
export const LIGHT = { base: 0.55, x: 0.3, y: 0.35 } as const;
export const OUTLINE = "#160c10";

/**
 * Shaded shape with a 1px dark outline: a rectangle or ellipse filled from a dark->light `ramp`,
 * lit from the top-left and dithered with Bayer noise. Outline pixels land outside the w x h box.
 */
export function shade(
  buf: PixelBuffer, x: number, y: number, w: number, h: number,
  ramp: readonly string[], ellipse: boolean, outline: string = OUTLINE,
): void {
  const norm = (i: number, j: number) => [((i + 0.5) / w) * 2 - 1, ((j + 0.5) / h) * 2 - 1] as const;
  const inside = (i: number, j: number): boolean => {
    if (!ellipse) return i >= 0 && j >= 0 && i < w && j < h;
    const [nx, ny] = norm(i, j);
    return nx * nx + ny * ny <= 1;
  };
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
    if (inside(i, j)) {
      const [nx, ny] = norm(i, j);
      const t = (LIGHT.base - LIGHT.x * nx - LIGHT.y * ny) * ramp.length + bayer(x + i, y + j);
      buf.set(x + i, y + j, ramp[clampIndex(t, ramp.length)]);
    } else if (inside(i + 1, j) || inside(i - 1, j) || inside(i, j + 1) || inside(i, j - 1)) {
      buf.set(x + i, y + j, outline);
    }
  }
}

/** Hand-authored sprite: each character maps to a colour via `legend`; anything else is transparent. */
export function drawGrid(rows: readonly string[], legend: Readonly<Record<string, string>>, w?: number, h?: number): PixelBuffer {
  const buf = new PixelBuffer(w ?? Math.max(...rows.map((r) => r.length)), h ?? rows.length);
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (legend[ch]) buf.set(i, j, legend[ch]); }));
  return buf;
}

/** Index into `ramp` for a vertical gradient `t` in [0,1] with dithering (backgrounds, skies, wood grain). */
export function dithered(t: number, ramp: readonly string[], x: number, y: number, strength = 1): string {
  return ramp[clampIndex(t * ramp.length + bayer(x, y) * strength, ramp.length)];
}
