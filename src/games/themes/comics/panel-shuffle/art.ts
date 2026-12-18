import { PixelBuffer, drawGrid } from "../../../engine/pixelart";
import { buildBox, halftone } from "../_shared/art-world";
import { C, MARK_BAD, MARK_OK, RAMP } from "../_shared/palette";
import { burstPoints, ellipse, fillShape, polygon, union } from "../_shared/shapes";

export type PanelState = "idle" | "good" | "bad";

const GOOD_RAMP = ["#8fd39a", "#c8f0cd", "#e6fae8", C.white] as const;
const BAD_RAMP = ["#e8908a", "#ffc9c2", "#ffe3df", C.white] as const;
const PANEL_RAMP: Record<PanelState, readonly string[]> = { idle: RAMP.paper, good: GOOD_RAMP, bad: BAD_RAMP };
const HATCH_STEP = 6;
const DASH = 3;
const CORNER_DOTS = 0.45;
const MARK_SIZE = 9;

/** Paper panel with ink outline, hard shadow and a halftone corner; a wrong panel also gets diagonal hatching (not colour alone). */
export function buildPanel(w: number, h: number, state: PanelState): PixelBuffer {
  const b = buildBox(w, h, PANEL_RAMP[state]);
  halftone(b, 2, 2, w - 2, h - 2, state === "bad" ? C.red : C.lgrey, (x, y) => Math.max(0, CORNER_DOTS - (x + y) / (w + h)) * 2);
  if (state === "bad") for (let y = 2; y < h; y++) for (let x = 2; x < w; x++) if ((x + y) % HATCH_STEP === 0) b.set(x, y, C.pink);
  return b;
}

/** Dashed outline for a slot nothing has been placed in yet. */
export function buildEmptySlot(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w + 3, h + 3);
  const dash = (i: number) => Math.floor(i / DASH) % 2 === 0;
  for (let i = 0; i < w; i++) if (dash(i)) { b.set(1 + i, 1, C.ink); b.set(1 + i, h, C.ink); }
  for (let j = 0; j < h; j++) if (dash(j)) { b.set(1, 1 + j, C.ink); b.set(w, 1 + j, C.ink); }
  return b;
}

/** Focus ring for the keyboard cursor: dashed blue, drawn around a chip. */
export function buildCursor(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w + 6, h + 6);
  const dash = (i: number) => Math.floor(i / 2) % 2 === 0;
  for (let i = 0; i < w + 6; i++) if (dash(i)) { b.set(i, 0, C.blue); b.set(i, 1, C.blue); b.set(i, h + 4, C.blue); b.set(i, h + 5, C.blue); }
  for (let j = 0; j < h + 6; j++) if (dash(j)) { b.set(0, j, C.blue); b.set(1, j, C.blue); b.set(w + 4, j, C.blue); b.set(w + 5, j, C.blue); }
  return b;
}

const CHECK = ["..........", "........oo", ".......oo.", "o.....oo..", "oo...oo...", ".oo.oo....", "..ooo.....", "...o......"];
const CROSS = ["oo.....oo", "ooo...ooo", ".ooo.ooo.", "..ooooo..", "...ooo...", "..ooooo..", ".ooo.ooo.", "ooo...ooo", "oo.....oo"];

/** Round badge with a check or a cross inside (the result icon). */
export function buildMark(ok: boolean): PixelBuffer {
  const size = MARK_SIZE + 4;
  const b = new PixelBuffer(size + 2, size + 2);
  fillShape(b, 1, 1, size, size, ellipse(size, size), [ok ? MARK_OK : MARK_BAD], { outline: 1 });
  b.blit(drawGrid(ok ? CHECK : CROSS, { o: C.ink }), 2, ok ? 4 : 3);
  return b;
}

const SUN_RAYS = 8;

/** Small pixel pictures for the panels; `kind` cycles with the slot number. */
export function buildArt(kind: number, size: number): PixelBuffer {
  const b = new PixelBuffer(size + 4, size + 4);
  const m = 2;
  switch (((kind % 4) + 4) % 4) {
    case 0: fillShape(b, m, m, size, size, polygon(burstPoints(size, size, SUN_RAYS, 0.62)), RAMP.yellow, { outline: 1 }); break;
    case 1: {
      const w = size;
      const h = Math.round(size * 0.6);
      const puff = union(ellipse(w * 0.6, h), (i, j) => ellipse(w * 0.55, h * 0.8)(i - w * 0.4, j - h * 0.2), (i, j) => j > h * 0.5 && i >= 0 && i < w && j < h);
      fillShape(b, m, m + Math.round(size * 0.2), w, h, puff, RAMP.blue, { outline: 1 });
      break;
    }
    case 2: fillShape(b, m, m, size, size, polygon(burstPoints(size, size, 5, 0.45)), RAMP.red, { outline: 1 }); break;
    default: fillShape(b, m, m, size, size, ellipse(size, size), RAMP.green, { outline: 1 });
  }
  return b;
}
