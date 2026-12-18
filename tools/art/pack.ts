/**
 * CLI: npx tsx tools/art/pack.ts --in <dir of processed PNGs> --out <dir> --name <sheetName> [--max-width 512] [--padding 1]
 * Writes <name>.png and <name>.json (Pixi atlas; load with Assets.load("<name>.json")).
 */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, parse, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readPng, writePng } from "./png.ts";
import { DEFAULT_PACK, packSprites } from "./packer.ts";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function main(): void {
  const inDir = arg("in");
  const outDir = arg("out");
  const name = arg("name");
  if (!inDir || !outDir || !name) {
    console.error("Usage: pack --in <dir> --out <dir> --name <sheetName> [--max-width 512] [--padding 1]");
    process.exit(1);
  }
  const files = readdirSync(resolve(inDir)).filter((f) => f.toLowerCase().endsWith(".png")).sort();
  const sprites = files.map((f) => ({ name: parse(f).name, image: readPng(join(resolve(inDir), f)) }));
  const { sheet, atlas } = packSprites(sprites, {
    maxWidth: Number(arg("max-width") ?? DEFAULT_PACK.maxWidth),
    padding: Number(arg("padding") ?? DEFAULT_PACK.padding),
    imageName: `${name}.png`,
  });
  mkdirSync(resolve(outDir), { recursive: true });
  writePng(join(resolve(outDir), `${name}.png`), sheet);
  writeFileSync(join(resolve(outDir), `${name}.json`), JSON.stringify(atlas, null, 2));
  console.log(`${sprites.length} sprite(s) -> ${name}.png (${sheet.width}x${sheet.height}) + ${name}.json`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
