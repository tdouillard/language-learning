import { Sprite, Texture } from "pixi.js";
import type { PixelBuffer } from "./pixelart";

/** Upload a PixelBuffer once as a nearest-neighbour texture (browser only). */
export function bufferToTexture(buf: PixelBuffer): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = buf.width;
  canvas.height = buf.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height), 0, 0);
  const texture = Texture.from(canvas);
  texture.source.scaleMode = "nearest";
  return texture;
}

export function spriteFromBuffer(buf: PixelBuffer, x = 0, y = 0, scale = 1): Sprite {
  const s = new Sprite(bufferToTexture(buf));
  s.position.set(x, y);
  s.scale.set(scale);
  return s;
}
