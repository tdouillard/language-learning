import { PixelBuffer, bayer, clampIndex, dithered, shade } from "../../../engine/pixelart";
import { BAD, GOOD, INK, PLATE, WOOD } from "./art-actors";
import type { Layout, Rect } from "./layout";

const BRICKS = ["#2a1d36", "#33233f", "#3c2a48", "#46324f"];
const MORTAR = "#1a1224";
const SKY = ["#0d0b24", "#1a1646", "#2a2466", "#44408f"];
const GRAIN = ["#4a2a14", "#6e4222", "#8e5a2e", "#b07a3e"];
const LIGHT_PIXEL = "#ffc46e2b";
const LAMP = { x: 150, y: 12, cx: 151, cy: 22, reach: 140, cutoff: 0.4 } as const;
const BRICK_H = 8;
const BRICK_W = 16;
const WINDOW = { x: 60, y: 20, w: 72, h: 58, sky: { x: 65, y: 25, w: 62, h: 48 } } as const;
const STAR_COUNT = 24;
const SHELF_Y = 76;

export type DishState = "idle" | "good" | "bad";

/** Brick wall, night window with dithered sky and stars, moon, hanging lamp and stew pot. */
export function buildBackdrop(l: Layout): PixelBuffer {
  const b = new PixelBuffer(l.width, l.height);
  for (let y = l.hud; y < l.counterTop + 2; y++) for (let x = 0; x < l.width; x++) {
    const r = (y - l.hud) >> 3;
    const ox = (r & 1) * (BRICK_W / 2);
    const mortar = (y - l.hud) % BRICK_H === BRICK_H - 1 || ((x + ox) & (BRICK_W - 1)) === BRICK_W - 1;
    const tint = (((x + ox) >> 4) * 7 + r * 13) % 5 / 5 * 3 + ((x * 3 + y * 5) % 7 === 0 ? 1 : 0) + bayer(x, y) * 0.5;
    b.set(x, y, mortar ? MORTAR : BRICKS[clampIndex(tint, BRICKS.length)]);
  }
  shade(b, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, WOOD, false);
  const s = WINDOW.sky;
  for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) b.set(x, y, dithered((y - s.y) / s.h, SKY, x, y, 1.2));
  for (let i = 0; i < STAR_COUNT; i++) b.set(66 + ((i * 29) % 58), 26 + ((i * 17) % 40), i % 3 ? "#fff6d8" : "#ffd166");
  shade(b, 100, 32, 14, 14, ["#c8b878", "#e8dca0", "#f8f0c8", "#fffbe8"], true);
  b.rect(104, 36, 2, 2, "#c8b878"); b.rect(108, 41, 2, 2, "#c8b878");
  b.rect(95, 25, 2, 48, "#4a2a14"); b.rect(65, 48, 62, 2, "#4a2a14");
  shade(b, 56, SHELF_Y, 80, 5, WOOD, false);
  b.rect(LAMP.x, LAMP.y, 2, 10, INK);
  shade(b, 138, 22, 26, 12, ["#7a4a1a", "#b87820", "#e8a030", "#ffd166"], true);
  const pot = ["#2a2a34", "#44444f", "#6a6a78", "#9a9aaa"];
  shade(b, 70, l.counterTop - 20, 34, 20, pot, false);
  shade(b, 64, l.counterTop - 16, 8, 5, pot.slice(1, 3), true);
  shade(b, 102, l.counterTop - 16, 8, 5, pot.slice(1, 3), true);
  return b;
}

/** Wood-grain counter, drawn in front of the characters. */
export function buildCounter(l: Layout): PixelBuffer {
  const b = new PixelBuffer(l.width, l.height);
  const ct = l.counterTop;
  for (let y = ct; y < l.height; y++) for (let x = 0; x < l.width; x++) {
    const v = Math.sin(x * 0.07 + Math.sin(y * 0.8) * 0.7 + Math.trunc(x / 40) * 2.3) * 0.5 + 0.5;
    const c = y < ct + 3 ? "#d29a56" : y < ct + 5 ? "#4a2a14" : x % 40 === 0 ? "#2a170a"
      : GRAIN[clampIndex(v * 3 + ((y - ct) / l.height) * 0.6 + bayer(x, y) * 0.8, GRAIN.length)];
    b.set(x, y, c);
  }
  return b;
}

/** Warm lamp light as a dithered overlay (no smooth alpha wash). */
export function buildLight(l: Layout): PixelBuffer {
  const b = new PixelBuffer(l.width, l.height);
  for (let y = l.hud; y < l.height; y++) for (let x = 0; x < l.width; x++) {
    const lv = 1 - Math.hypot(x - LAMP.cx, y - LAMP.cy) / LAMP.reach;
    if (lv > 0 && lv + bayer(x, y) * 0.5 > LAMP.cutoff) b.set(x, y, LIGHT_PIXEL);
  }
  return b;
}

const DISH_RAMPS: Record<DishState, readonly string[]> = { idle: WOOD, good: GOOD, bad: BAD };
const TRAY = ["#3a2412", "#4a2a14"];
const PLATE_SHADES = ["#9aa4b8", "#cfd8e6", "#f4f8ff", "#ffffff"];
const TRAY_INSET = 4;
const PLATE_PAD = 8;
const PLATE_H = 10;
const PLATE_FROM_BOTTOM = 16;

/** Tray with an inset and a plate; the outline needs a 1px margin, so the buffer is (w+2) x (h+2). */
export function buildDishFrame(r: Rect, state: DishState): PixelBuffer {
  const b = new PixelBuffer(r.w + 2, r.h + 2);
  shade(b, 1, 1, r.w, r.h, DISH_RAMPS[state], false);
  shade(b, 1 + TRAY_INSET, 1 + TRAY_INSET, r.w - 2 * TRAY_INSET, r.h - 2 * TRAY_INSET, TRAY, false);
  shade(b, 1 + PLATE_PAD, 1 + r.h - PLATE_FROM_BOTTOM, r.w - 2 * PLATE_PAD, PLATE_H, PLATE_SHADES, true);
  return b;
}

export function buildBadge(size: number): PixelBuffer {
  const b = new PixelBuffer(size + 2, size + 2);
  shade(b, 1, 1, size, size, ["#2a1a0e", "#3a2412"], true);
  return b;
}

const TAIL_ROWS: readonly (readonly [number, number, number, string])[] = [
  [0, 0, 6, "#fffbee"], [1, 1, 4, "#fffbee"], [2, 2, 2, "#fffbee"],
  [-1, 0, 1, INK], [6, 0, 1, INK], [0, 2, 1, INK], [5, 2, 1, INK], [2, 3, 2, INK],
];
const TAIL_X_FROM_RIGHT = 24;

/** Speech bubble (plate ramp, outlined) with a small tail pointing down at the customer. */
export function buildBubble(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 5);
  shade(b, 1, 1, w, h, PLATE, false);
  for (const [dx, dy, len, c] of TAIL_ROWS) b.rect(1 + w - TAIL_X_FROM_RIGHT + dx, 1 + h + dy, len, 1, c);
  return b;
}

export function buildPanel(w: number, h: number, ramp: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(w + 2, h + 2);
  shade(b, 1, 1, w, h, ramp, false);
  return b;
}

export function buildHudStrip(width: number, hud: number): PixelBuffer {
  const b = new PixelBuffer(width, hud + 1);
  b.rect(0, 0, width, hud, "#120d1c");
  b.rect(0, hud, width, 1, "#2a1a0e");
  return b;
}
