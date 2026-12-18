import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { packSprites } from "../../tools/art/packer.ts";
import { encodePng } from "../../tools/art/png.ts";
import { pixelate } from "../../tools/art/pixelate.ts";
import { downscale, fitSize, makePalette, parseHex, quantize, type Raster } from "../../tools/art/quantize.ts";
import { PNG } from "pngjs";

const solid = (w: number, h: number, rgba: [number, number, number, number]): Raster => {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(rgba, i * 4);
  return { width: w, height: h, data };
};
const px = (r: Raster, x: number, y: number) => Array.from(r.data.subarray((y * r.width + x) * 4, (y * r.width + x) * 4 + 4));

describe("palettes", () => {
  it("every theme has 32 unique valid colours", () => {
    const dir = "tools/art/palettes";
    const files = readdirSync(dir);
    expect(files.sort()).toEqual(["comics.json", "kitchen.json", "thriller.json", "video-games.json"]);
    for (const f of files) {
      const { colors } = JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as { colors: string[] };
      expect(colors).toHaveLength(32);
      expect(new Set(colors).size).toBe(32);
      colors.forEach((c) => expect(() => parseHex(c)).not.toThrow());
    }
  });
});

describe("quantize", () => {
  const pal = makePalette(["#000000", "#ffffff", "#ff0000"]);

  it("snaps to the nearest palette colour and thresholds alpha", () => {
    const src: Raster = { width: 3, height: 1, data: new Uint8Array([250, 10, 10, 255, 20, 20, 20, 255, 200, 200, 200, 10]) };
    const out = quantize(src, pal);
    expect(px(out, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(px(out, 1, 0)).toEqual([0, 0, 0, 255]);
    expect(px(out, 2, 0)).toEqual([0, 0, 0, 0]);
  });

  it("only outputs palette colours, with and without dither", () => {
    const g = new Uint8Array(16 * 16 * 4);
    for (let i = 0; i < 256; i++) g.set([i, i, i, 255], i * 4);
    const src = { width: 16, height: 16, data: g };
    for (const d of [false, true]) {
      const out = quantize(src, pal, d);
      const set = new Set<string>();
      for (let i = 0; i < 256; i++) set.add(px(out, i % 16, Math.floor(i / 16)).join());
      for (const s of set) expect(["0,0,0,255", "255,255,255,255", "255,0,0,255"]).toContain(s);
    }
  });

  it("dithering mixes colours near a decision boundary, plain does not", () => {
    const grey = solid(8, 8, [100, 100, 100, 255]);
    const bw = makePalette(["#000000", "#ffffff"]);
    const count = (r: Raster) => new Set(Array.from({ length: 64 }, (_, i) => r.data[i * 4])).size;
    expect(count(quantize(grey, bw, false))).toBe(1);
    expect(count(quantize(grey, bw, true))).toBe(2);
  });
});

describe("downscale / pixelate", () => {
  it("area averages, nearest samples", () => {
    const src: Raster = { width: 2, height: 1, data: new Uint8Array([0, 0, 0, 255, 100, 100, 100, 255]) };
    expect(px(downscale(src, 1, 1, "area"), 0, 0)).toEqual([50, 50, 50, 255]);
    expect(downscale(src, 2, 1, "nearest").data).toEqual(src.data);
  });

  it("fitSize keeps aspect ratio", () => {
    expect(fitSize(200, 100, 48)).toEqual([48, 24]);
  });

  it("pixelate produces target size", () => {
    const out = pixelate(solid(100, 50, [255, 0, 0, 255]), makePalette(["#ff0000", "#0000ff"]), { size: 10, dither: false, sampling: "area" });
    expect([out.width, out.height]).toEqual([10, 5]);
    expect(px(out, 3, 3)).toEqual([255, 0, 0, 255]);
  });
});

describe("packer", () => {
  const sprites = [
    { name: "a", image: solid(10, 10, [1, 2, 3, 255]) },
    { name: "b", image: solid(10, 6, [4, 5, 6, 255]) },
    { name: "c", image: solid(10, 8, [7, 8, 9, 255]) },
  ];

  it("places sprites without overlap and copies pixels", () => {
    const { sheet, atlas } = packSprites(sprites, { maxWidth: 24, padding: 1, imageName: "t.png" });
    expect(Object.keys(atlas.frames).sort()).toEqual(["a", "b", "c"]);
    expect(atlas.meta.size).toEqual({ w: sheet.width, h: sheet.height });
    const f = Object.values(atlas.frames).map((x) => x.frame);
    for (let i = 0; i < f.length; i++) {
      expect(f[i].x + f[i].w).toBeLessThanOrEqual(sheet.width);
      expect(f[i].y + f[i].h).toBeLessThanOrEqual(sheet.height);
      for (let j = i + 1; j < f.length; j++) {
        const sep = f[i].x + f[i].w <= f[j].x || f[j].x + f[j].w <= f[i].x || f[i].y + f[i].h <= f[j].y || f[j].y + f[j].h <= f[i].y;
        expect(sep).toBe(true);
      }
    }
    const b = atlas.frames.b.frame;
    expect(px(sheet, b.x, b.y)).toEqual([4, 5, 6, 255]);
    expect(px(sheet, 0, 0)).toEqual([0, 0, 0, 0]);
  });

  it("is deterministic, rejects duplicates and oversized sprites, and encodes valid PNG", () => {
    const o = { maxWidth: 24, padding: 1, imageName: "t.png" };
    expect(packSprites(sprites, o).atlas).toEqual(packSprites([...sprites].reverse(), o).atlas);
    expect(() => packSprites([sprites[0], sprites[0]], o)).toThrow(/Duplicate/);
    expect(() => packSprites([{ name: "w", image: solid(30, 2, [0, 0, 0, 255]) }], o)).toThrow(/wider/);
    const { sheet } = packSprites(sprites, o);
    const back = PNG.sync.read(encodePng(sheet));
    expect([back.width, back.height]).toEqual([sheet.width, sheet.height]);
  });
});
