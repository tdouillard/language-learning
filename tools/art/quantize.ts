/** Pixel-art core: RGBA buffers, downscale, OKLab palette quantization. Pure functions, no I/O. */

export interface Raster {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel. */
  data: Uint8Array;
}

export type Lab = readonly [number, number, number];
export type Rgb = readonly [number, number, number];

/** Alpha below this becomes fully transparent, otherwise fully opaque (crisp pixel art). */
export const ALPHA_CUTOFF = 128;
/** Dither strength in OKLab-L units (applied as +-bias around the Bayer threshold). */
export const DITHER_STRENGTH = 0.08;

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function parseHex(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Invalid hex colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toLinear = (c: number): number => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** sRGB (0-255) -> OKLab (Bjorn Ottosson, public domain). */
export function rgbToOklab([r, g, b]: Rgb): Lab {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export interface Palette {
  rgb: Rgb[];
  lab: Lab[];
}

export function makePalette(hexColors: string[]): Palette {
  if (hexColors.length === 0) throw new Error("Palette is empty");
  const rgb = hexColors.map(parseHex);
  return { rgb, lab: rgb.map(rgbToOklab) };
}

export function nearestIndex(lab: Lab, palette: Palette): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < palette.lab.length; i++) {
    const p = palette.lab[i];
    const d = (lab[0] - p[0]) ** 2 + (lab[1] - p[1]) ** 2 + (lab[2] - p[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Snap every pixel to its nearest palette colour in OKLab.
 * `dither` enables 4x4 ordered (Bayer) dithering: the lightness is biased by the
 * threshold matrix before the lookup, so flat gradients break into patterns.
 */
export function quantize(src: Raster, palette: Palette, dither = false): Raster {
  const out = new Uint8Array(src.data.length);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      if (src.data[i + 3] < ALPHA_CUTOFF) continue; // stays 0,0,0,0
      const [L, a, b] = rgbToOklab([src.data[i], src.data[i + 1], src.data[i + 2]]);
      const bias = dither ? (BAYER4[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * DITHER_STRENGTH : 0;
      const c = palette.rgb[nearestIndex([L + bias, a, b], palette)];
      out[i] = c[0];
      out[i + 1] = c[1];
      out[i + 2] = c[2];
      out[i + 3] = 255;
    }
  }
  return { width: src.width, height: src.height, data: out };
}

/** Fit inside `size` x `size` keeping aspect ratio. Returns the target dimensions. */
export function fitSize(w: number, h: number, size: number): [number, number] {
  const k = size / Math.max(w, h);
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/**
 * Downscale. "area" averages the covered source box (alpha-weighted); "nearest" samples the box centre.
 */
export function downscale(src: Raster, dw: number, dh: number, mode: "area" | "nearest" = "area"): Raster {
  const out = new Uint8Array(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    const y0 = (y * src.height) / dh;
    const y1 = ((y + 1) * src.height) / dh;
    for (let x = 0; x < dw; x++) {
      const x0 = (x * src.width) / dw;
      const x1 = ((x + 1) * src.width) / dw;
      const o = (y * dw + x) * 4;
      if (mode === "nearest") {
        const sx = Math.min(src.width - 1, Math.floor((x0 + x1) / 2));
        const sy = Math.min(src.height - 1, Math.floor((y0 + y1) / 2));
        const s = (sy * src.width + sx) * 4;
        out.set(src.data.subarray(s, s + 4), o);
        continue;
      }
      let r = 0, g = 0, b = 0, a = 0, wsum = 0;
      for (let sy = Math.floor(y0); sy < Math.ceil(y1); sy++) {
        const wy = Math.min(sy + 1, y1) - Math.max(sy, y0);
        for (let sx = Math.floor(x0); sx < Math.ceil(x1); sx++) {
          const w = wy * (Math.min(sx + 1, x1) - Math.max(sx, x0));
          const s = (sy * src.width + sx) * 4;
          const wa = w * src.data[s + 3];
          r += src.data[s] * wa;
          g += src.data[s + 1] * wa;
          b += src.data[s + 2] * wa;
          a += wa;
          wsum += w;
        }
      }
      if (a > 0) {
        out[o] = Math.round(r / a);
        out[o + 1] = Math.round(g / a);
        out[o + 2] = Math.round(b / a);
        out[o + 3] = Math.round(a / wsum);
      }
    }
  }
  return { width: dw, height: dh, data: out };
}
