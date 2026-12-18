/* Writes the PWA icons (public/icon-192.png, icon-512.png) from the 16x16 pixel design of public/icon.svg.
   Original art, no third-party assets. Run: npx tsx tools/art/icons.ts */
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writePng } from "./png.ts";
import type { Raster } from "./quantize.ts";

const GRID = 16;
const SIZES = [192, 512] as const;
type Rgb = readonly [number, number, number];

const BG: Rgb = [0x1b, 0x1b, 0x2f];
const GOLD: Rgb = [0xff, 0xd1, 0x66];
const RED: Rgb = [0xef, 0x47, 0x6f];
const WHITE: Rgb = [0xff, 0xff, 0xff];

/** Colour of one design pixel: a gold frame, a red tile and a white "L" (same shapes as icon.svg). */
function designPixel(x: number, y: number): Rgb {
  if (x === 6 && y >= 5 && y <= 9) return WHITE;
  if (y === 10 && x >= 6 && x <= 9) return WHITE;
  if (x >= 4 && x < 12 && y >= 4 && y < 12) return RED;
  if (x >= 3 && x < 13 && y >= 3 && y < 13) return GOLD;
  return BG;
}

export function renderIcon(size: number): Raster {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = designPixel(Math.floor((x * GRID) / size), Math.floor((y * GRID) / size));
      data.set([r, g, b, 255], (y * size + x) * 4);
    }
  }
  return { width: size, height: size, data };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = resolve(dirname(fileURLToPath(import.meta.url)), "../../public");
  mkdirSync(out, { recursive: true });
  for (const size of SIZES) writePng(resolve(out, `icon-${size}.png`), renderIcon(size));
}
