import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import type { Raster } from "./quantize.ts";

export function readPng(path: string): Raster {
  const png = PNG.sync.read(readFileSync(path));
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
}

export function encodePng(r: Raster): Buffer {
  const png = new PNG({ width: r.width, height: r.height });
  png.data = Buffer.from(r.data);
  return PNG.sync.write(png);
}

export function writePng(path: string, r: Raster): void {
  writeFileSync(path, encodePng(r));
}
