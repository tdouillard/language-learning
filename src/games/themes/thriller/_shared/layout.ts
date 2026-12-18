import { pointInRect } from "../../../engine/input";
import type { Rect } from "./draw";
import { LOOK } from "./look";

export type { Rect };

/** Centred horizontal row of `n` equal boxes inside `area`; boxes shrink (never overlap) when they don't fit. */
export function rowRects(area: Rect, n: number, maxW: number, h: number, minGap: number): Rect[] {
  const w = Math.min(maxW, Math.floor((area.w - (n + 1) * minGap) / n));
  const gap = Math.floor((area.w - n * w) / (n + 1));
  return Array.from({ length: n }, (_, i) => ({ x: area.x + gap + i * (w + gap), y: area.y, w, h }));
}

/** Vertical stack of `n` boxes spread evenly over `area`. */
export function stackRects(area: Rect, n: number, w: number, maxH: number, minGap: number): Rect[] {
  const h = Math.min(maxH, Math.floor((area.h - (n - 1) * minGap) / n));
  const gap = n > 1 ? Math.floor((area.h - n * h) / (n - 1)) : 0;
  return Array.from({ length: n }, (_, i) => ({ x: area.x + Math.floor((area.w - w) / 2), y: area.y + i * (h + gap), w: Math.min(w, area.w), h }));
}

export const hitIndex = (rects: readonly Rect[], p: { x: number; y: number }): number => rects.findIndex((r) => pointInRect(p, r));

export const hudHeight = (): number => LOOK.hud.height;

/** Wrap a cursor index within `n` boxes. */
export const wrapIndex = (i: number, n: number): number => ((i % n) + n) % n;

/** Keyboard focus over `n` choices; stays hidden until the player first uses the arrows. */
export class Focus {
  index = 0;
  active = false;
  move(dx: number, dy: number, n: number): void {
    this.active = true;
    this.index = wrapIndex(this.index + dx + dy, n);
  }
  reset(): void { this.index = 0; }
}
