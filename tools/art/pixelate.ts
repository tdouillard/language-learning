/**
 * CLI: npx tsx tools/art/pixelate.ts --in <dir> --out <dir> --theme <name> [--size 48] [--dither] [--sampling area|nearest]
 * Converts every PNG in <in> into a palette-locked pixel sprite in <out>.
 */
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, parse, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readPng, writePng } from "./png.ts";
import { downscale, fitSize, makePalette, quantize, type Palette, type Raster } from "./quantize.ts";

export const THEMES = ["video-games", "comics", "thriller", "kitchen"] as const;
export const DEFAULT_SIZE = 48;

const here = dirname(fileURLToPath(import.meta.url));

export function loadPalette(theme: string): Palette {
  const file = join(here, "palettes", `${theme}.json`);
  const json = JSON.parse(readFileSync(file, "utf8")) as { colors: string[] };
  return makePalette(json.colors);
}

export interface PixelateOptions {
  size: number;
  dither: boolean;
  sampling: "area" | "nearest";
}

export function pixelate(src: Raster, palette: Palette, opts: PixelateOptions): Raster {
  const [w, h] = fitSize(src.width, src.height, opts.size);
  return quantize(downscale(src, w, h, opts.sampling), palette, opts.dither);
}

function parseArgs(argv: string[]): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

function main(): void {
  const a = parseArgs(process.argv.slice(2));
  const inDir = a.in as string | undefined;
  const outDir = a.out as string | undefined;
  const theme = a.theme as string | undefined;
  if (!inDir || !outDir || !theme || !(THEMES as readonly string[]).includes(theme)) {
    console.error(`Usage: pixelate --in <dir> --out <dir> --theme <${THEMES.join("|")}> [--size ${DEFAULT_SIZE}] [--dither] [--sampling area|nearest]`);
    process.exit(1);
  }
  const sampling = a.sampling === "nearest" ? "nearest" : "area";
  const opts: PixelateOptions = { size: Number(a.size ?? DEFAULT_SIZE), dither: a.dither === true, sampling };
  if (!Number.isInteger(opts.size) || opts.size < 1) throw new Error("--size must be a positive integer");
  const palette = loadPalette(theme);
  mkdirSync(resolve(outDir), { recursive: true });
  const files = readdirSync(resolve(inDir)).filter((f) => f.toLowerCase().endsWith(".png"));
  for (const f of files) {
    const res = pixelate(readPng(join(resolve(inDir), f)), palette, opts);
    writePng(join(resolve(outDir), `${parse(f).name}.png`), res);
    console.log(`${f} -> ${res.width}x${res.height}`);
  }
  console.log(`${files.length} sprite(s) written to ${outDir}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
