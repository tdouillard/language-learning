/** Shelf packer producing a spritesheet raster + a Pixi-compatible (TexturePacker "hash") JSON atlas. */
import type { Raster } from "./quantize.ts";

export interface Sprite {
  name: string;
  image: Raster;
}

export interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
  rotated: false;
  trimmed: false;
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
}

export interface Atlas {
  frames: Record<string, AtlasFrame>;
  meta: { app: string; version: string; image: string; format: "RGBA8888"; size: { w: number; h: number }; scale: "1" };
}

export interface PackOptions {
  /** Max sheet width in px. */
  maxWidth: number;
  /** Transparent gap between sprites (avoids bleeding with linear filtering). */
  padding: number;
  imageName: string;
}

export const DEFAULT_PACK: PackOptions = { maxWidth: 512, padding: 1, imageName: "sheet.png" };

export function packSprites(sprites: Sprite[], opts: PackOptions = DEFAULT_PACK): { sheet: Raster; atlas: Atlas } {
  const names = new Set<string>();
  for (const s of sprites) {
    if (names.has(s.name)) throw new Error(`Duplicate sprite name: ${s.name}`);
    names.add(s.name);
    if (s.image.width + opts.padding * 2 > opts.maxWidth) throw new Error(`Sprite ${s.name} wider than maxWidth`);
  }
  // Tallest first, then name for deterministic output.
  const sorted = [...sprites].sort((a, b) => b.image.height - a.image.height || a.name.localeCompare(b.name));
  const pad = opts.padding;
  const placed: { s: Sprite; x: number; y: number }[] = [];
  let x = pad, y = pad, rowH = 0, usedW = 0;
  for (const s of sorted) {
    if (x + s.image.width + pad > opts.maxWidth) {
      x = pad;
      y += rowH + pad;
      rowH = 0;
    }
    placed.push({ s, x, y });
    x += s.image.width + pad;
    rowH = Math.max(rowH, s.image.height);
    usedW = Math.max(usedW, x);
  }
  const width = Math.max(1, usedW);
  const height = Math.max(1, y + rowH + pad);
  const data = new Uint8Array(width * height * 4);
  const frames: Record<string, AtlasFrame> = {};
  for (const { s, x: px, y: py } of placed) {
    const { width: w, height: h } = s.image;
    for (let row = 0; row < h; row++) {
      const from = row * w * 4;
      data.set(s.image.data.subarray(from, from + w * 4), ((py + row) * width + px) * 4);
    }
    frames[s.name] = {
      frame: { x: px, y: py, w, h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w, h },
      sourceSize: { w, h },
    };
  }
  return {
    sheet: { width, height, data },
    atlas: { frames, meta: { app: "learnings-art", version: "1.0", image: opts.imageName, format: "RGBA8888", size: { w: width, h: height }, scale: "1" } },
  };
}
