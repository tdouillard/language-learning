import { PixelBuffer, bayer, clampIndex, dithered, shade } from "../../../engine/pixelart";
import { LOOK } from "./look";
import type { Rect } from "./draw";
import { AMBER, INK, NAVY, NIGHT, PAPER, STEEL } from "./palette";

const WALL = [NIGHT[1], NIGHT[2], "#1c2d52"];
const STRIPE_W = 12;
const BASEBOARD_H = 3;
const SKY = [NIGHT[0], NIGHT[1], NIGHT[2], NIGHT[3]];
const SLAT_H = 4;
const WINDOW_LIGHTS = 14;

/** Night-blue wallpaper (dithered gradient + vertical stripes) over a plank floor below `horizon`. */
export function buildWall(w: number, h: number, hud: number, horizon: number): PixelBuffer {
  const b = new PixelBuffer(w, h);
  for (let y = hud; y < horizon; y++) for (let x = 0; x < w; x++) {
    const stripe = Math.floor(x / STRIPE_W) % 2 === 0 ? 0.18 : 0;
    b.set(x, y, dithered((y - hud) / (horizon - hud) + stripe * 0.5, WALL, x, y, 1.1));
  }
  b.rect(0, horizon - BASEBOARD_H, w, BASEBOARD_H, NIGHT[3]);
  b.rect(0, horizon - BASEBOARD_H, w, 1, NIGHT[4]);
  for (let y = horizon; y < h; y++) for (let x = 0; x < w; x++) {
    const plank = (x + Math.floor((y - horizon) / 6) * 17) % 28 === 0;
    b.set(x, y, plank ? NIGHT[0] : dithered(0.3 + ((y - horizon) / (h - horizon)) * 0.2, [NIGHT[0], NIGHT[1], NIGHT[2]], x, y));
  }
  return b;
}

/** Window onto a rainy city night: dithered sky, lit windows, blind slats, frame. The sky area is `inner`. */
export function buildWindow(w: number, h: number): { buf: PixelBuffer; inner: Rect } {
  const buf = new PixelBuffer(w + 2, h + 2);
  shade(buf, 1, 1, w, h, STEEL, false);
  const inner = { x: 3, y: 3, w: w - 4, h: h - 4 };
  for (let y = inner.y; y < inner.y + inner.h; y++) for (let x = inner.x; x < inner.x + inner.w; x++) {
    buf.set(x, y, dithered(1 - (y - inner.y) / inner.h, SKY, x, y, 1.2));
  }
  for (let i = 0; i < WINDOW_LIGHTS; i++) {
    const lx = inner.x + 2 + ((i * 37) % (inner.w - 6));
    const ly = inner.y + inner.h - 3 - ((i * 11) % Math.max(4, inner.h >> 1));
    buf.rect(lx, ly, 2, 2, i % 3 ? AMBER[2] : AMBER[1]);
  }
  for (let y = inner.y; y < inner.y + inner.h; y += SLAT_H * 2) {
    buf.rect(inner.x, y, inner.w, 1, INK);
    buf.rect(inner.x, y + 1, inner.w, 1, NIGHT[1]);
  }
  buf.rect(inner.x + (inner.w >> 1), inner.y, 1, inner.h, STEEL[1]);
  return { buf, inner: { x: inner.x - 1, y: inner.y - 1, w: inner.w, h: inner.h } };
}

/** Dithered, volumetric light cone: soft outer band + stronger core, narrowing in brightness with distance. */
export function buildCone(
  w: number, h: number, apexX: number, apexY: number, baseY: number, topW: number, botW: number, color = "#ffb347",
): PixelBuffer {
  const b = new PixelBuffer(w, h);
  const [r, g, bl] = [color.slice(1, 3), color.slice(3, 5), color.slice(5, 7)];
  const soft = `#${r}${g}${bl}${LOOK.cone.alphaSoft.toString(16)}`;
  const strong = `#${r}${g}${bl}${LOOK.cone.alphaStrong.toString(16)}`;
  for (let y = apexY; y < baseY; y++) {
    const t = (y - apexY) / (baseY - apexY);
    const half = (topW + (botW - topW) * t) / 2;
    for (let x = Math.floor(apexX - half); x <= Math.ceil(apexX + half); x++) {
      const d = Math.abs(x - apexX) / half;
      if (d > 1) continue;
      const lv = (1 - d * 0.85) * (1 - t * 0.5);
      const v = lv + bayer(x, y) * 0.5;
      if (v > LOOK.cone.cutoff + LOOK.cone.strongStep) b.set(x, y, strong);
      else if (v > LOOK.cone.cutoff) b.set(x, y, soft);
    }
  }
  return b;
}

/** Dark dithered corners that pull the eye to the lit centre. */
export function buildVignette(w: number, h: number, hud: number): PixelBuffer {
  const b = new PixelBuffer(w, h);
  const alpha = LOOK.vignette.alpha.toString(16);
  for (let y = hud; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot((x / w) * 2 - 1, ((y - hud) / (h - hud)) * 2 - 1) / Math.SQRT2;
    if (d + bayer(x, y) * LOOK.vignette.dither > LOOK.vignette.start) b.set(x, y, `#05070d${alpha}`);
  }
  return b;
}

export function buildPanel(w: number, h: number, ramp: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, ramp, false);
  return b;
}

export function buildHudStrip(w: number, hud: number): PixelBuffer {
  const b = new PixelBuffer(w, hud + 1);
  b.rect(0, 0, w, hud, NIGHT[1]);
  b.rect(0, hud, w, 1, NIGHT[3]);
  return b;
}

const TAIL = 4;

/** Paper speech bubble with a tail on the left (`tailX` from the bubble's left edge). */
export function buildBubble(w: number, h: number, tailX: number): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + TAIL + 2);
  shade(b, 1, 1, w, h, PAPER, false);
  for (let i = 0; i < TAIL; i++) {
    b.rect(1 + tailX + i, 1 + h + i, TAIL * 2 - i * 2, 1, PAPER[3]);
    b.set(tailX + i, 1 + h + i, INK);
    b.set(1 + tailX + TAIL * 2 - i - 1, 1 + h + i, INK);
  }
  b.rect(1 + tailX + 3, 1 + h + TAIL - 1, 2, 1, INK);
  return b;
}

/** Index of the `ramp` colour for a normalised brightness, for hand-shaded props. */
export const pick = (ramp: readonly string[], t: number): string => ramp[clampIndex(t * ramp.length, ramp.length)];
export { NAVY };
