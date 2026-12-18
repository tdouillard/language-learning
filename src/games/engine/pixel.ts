import type { Graphics } from "pixi.js";

export const hexToNumber = (hex: string): number => parseInt(hex.replace("#", ""), 16);

/** Small helper for the few per-frame dynamic pixels (bars, sparks, mouth); everything else is pre-rendered. */
export class Pen {
  constructor(readonly g: Graphics) {}

  rect(color: string, x: number, y: number, w: number, h: number, alpha = 1): void {
    this.g.rect(Math.round(x), Math.round(y), w, h).fill({ color, alpha });
  }
}
