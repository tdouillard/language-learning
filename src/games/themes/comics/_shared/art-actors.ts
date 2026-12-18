import { PixelBuffer, drawGrid } from "../../../engine/pixelart";
import { C, RAMP } from "./palette";
import { ellipse, fillShape, rect, rrect } from "./shapes";

export type HeroMood = "idle" | "cheer" | "oops";
export type VillainMood = "idle" | "hurt";

export const ACTOR_W = 48;
export const ACTOR_H = 64;
export const BUST_W = 28;
export const BUST_H = 28;

const HAT = ["#000000", "#1a1a1a", "#2a2a3a", "#3a3a52"];
const VILLAIN_SKIN = RAMP.green;
const EMBLEM = ["...y...", "..yyy..", ".yyyyy.", "yyyyyyy", ".yyyyy.", "..yyy..", "...y..."];

const box = (b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: readonly string[], r = 2, outline = 1): void =>
  fillShape(b, x, y, w, h, r > 0 ? rrect(w, h, r) : rect(w, h), ramp, { outline });
const oval = (b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: readonly string[]): void =>
  fillShape(b, x, y, w, h, ellipse(w, h), ramp, { outline: 1 });

/** Hero "Inkjet": yellow cap, blue mask, red cape, nib emblem. Head drawn at (ox, oy) so busts reuse it. */
function heroHead(b: PixelBuffer, ox: number, oy: number, mood: HeroMood): void {
  oval(b, ox, oy + 5, 22, 20, RAMP.skin);
  box(b, ox + 1, oy + 11, 20, 6, RAMP.night, 2);
  b.rect(ox + 5, oy + 12, 4, 3, C.white); b.rect(ox + 13, oy + 12, 4, 3, C.white);
  const look = mood === "oops" ? 0 : 1;
  b.rect(ox + 6 + look, oy + 13, 2, 2, C.ink); b.rect(ox + 14 + look, oy + 13, 2, 2, C.ink);
  b.rect(ox + 22, oy + 12, 5, 2, C.dblue); b.rect(ox + 24, oy + 14, 4, 2, C.blue);
  box(b, ox, oy, 22, 9, RAMP.yellow, 3);
  b.rect(ox + 9, oy + 2, 4, 2, C.red);
  if (mood === "cheer") { b.rect(ox + 7, oy + 19, 8, 3, C.white); b.rect(ox + 6, oy + 18, 1, 1, C.ink); b.rect(ox + 15, oy + 18, 1, 1, C.ink); b.rect(ox + 7, oy + 22, 8, 1, C.ink); }
  else if (mood === "oops") { b.rect(ox + 9, oy + 19, 4, 3, C.ink); b.rect(ox + 20, oy + 6, 2, 3, C.sky); }
  else { b.rect(ox + 8, oy + 20, 6, 1, C.ink); b.rect(ox + 14, oy + 19, 1, 1, C.ink); }
}

export function buildHero(mood: HeroMood = "idle"): PixelBuffer {
  const b = new PixelBuffer(ACTOR_W, ACTOR_H);
  box(b, 5, 26, 38, 30, RAMP.red, 4);
  box(b, 14, 48, 8, 12, RAMP.blue, 1); box(b, 26, 48, 8, 12, RAMP.blue, 1);
  box(b, 12, 57, 11, 5, RAMP.yellow, 2); box(b, 25, 57, 11, 5, RAMP.yellow, 2);
  box(b, 12, 28, 24, 22, RAMP.blue, 3);
  b.rect(12, 43, 24, 3, C.yellow); b.rect(22, 43, 4, 3, C.red);
  b.blit(drawGrid(EMBLEM, { y: C.yellow }), 20, 31);
  const up = mood === "cheer";
  oval(b, 3, up ? 24 : 30, 9, 15, RAMP.blue);
  oval(b, 36, up ? 12 : 30, 9, up ? 17 : 15, RAMP.blue);
  oval(b, 2, 42, 10, 8, RAMP.paper);
  oval(b, up ? 35 : 36, up ? 6 : 42, 10, 8, RAMP.paper);
  heroHead(b, 12, 4, mood);
  return b;
}

export function buildHeroBust(mood: HeroMood = "idle"): PixelBuffer {
  const b = new PixelBuffer(BUST_W, BUST_H);
  heroHead(b, 2, 1, mood);
  return b;
}

const VILLAIN_BROWS: readonly (readonly [number, number])[] = [[0, 0], [1, 1], [2, 1], [3, 2], [4, 2]];

function villainHead(b: PixelBuffer, ox: number, oy: number, mood: VillainMood): void {
  oval(b, ox, oy + 9, 24, 20, VILLAIN_SKIN);
  box(b, ox + 3, oy, 18, 10, HAT, 1, 1);
  b.rect(ox + 3, oy + 7, 18, 3, C.red);
  box(b, ox - 2, oy + 9, 28, 3, HAT, 1, 1);
  const hurt = mood === "hurt";
  for (const ex of [5, 14]) {
    b.rect(ox + ex, oy + 14, 5, 4, C.white);
    if (hurt) { b.rect(ox + ex + 1, oy + 14, 1, 1, C.ink); b.rect(ox + ex + 3, oy + 14, 1, 1, C.ink); b.rect(ox + ex + 2, oy + 15, 1, 2, C.ink); b.rect(ox + ex + 1, oy + 17, 1, 1, C.ink); b.rect(ox + ex + 3, oy + 17, 1, 1, C.ink); }
    else b.rect(ox + ex + 2, oy + 15, 2, 2, C.ink);
  }
  for (const [dx, dy] of VILLAIN_BROWS) { b.set(ox + 4 + dx, oy + 12 + dy, C.ink); b.set(ox + 19 - dx, oy + 12 + dy, C.ink); }
  b.rect(ox + 5, oy + 22, 14, 3, C.ink); b.rect(ox + 3, oy + 21, 3, 2, C.ink); b.rect(ox + 18, oy + 21, 3, 2, C.ink);
  if (hurt) { b.rect(ox + 9, oy + 25, 6, 4, C.ink); b.rect(ox + 11, oy + 27, 2, 1, C.red); }
  else { b.rect(ox + 7, oy + 26, 10, 2, C.white); b.rect(ox + 7, oy + 25, 10, 1, C.ink); b.rect(ox + 7, oy + 28, 10, 1, C.ink); }
}

/** Villain "Baron Blot": top hat, green face, moustache, plum coat. */
export function buildVillain(mood: VillainMood = "idle"): PixelBuffer {
  const b = new PixelBuffer(ACTOR_W, ACTOR_H);
  box(b, 4, 30, 40, 28, RAMP.plum, 4);
  box(b, 14, 50, 8, 11, RAMP.night, 1); box(b, 26, 50, 8, 11, RAMP.night, 1);
  box(b, 12, 58, 11, 5, HAT, 2); box(b, 25, 58, 11, 5, HAT, 2);
  box(b, 11, 32, 26, 20, RAMP.purple, 3);
  b.rect(20, 33, 8, 4, C.red); b.rect(23, 34, 2, 2, C.yellow);
  b.rect(23, 40, 2, 2, C.yellow); b.rect(23, 46, 2, 2, C.yellow);
  const hurt = mood === "hurt";
  oval(b, 2, hurt ? 24 : 34, 9, 15, RAMP.plum); oval(b, 37, hurt ? 24 : 34, 9, 15, RAMP.plum);
  oval(b, 1, hurt ? 20 : 46, 10, 8, RAMP.paper); oval(b, 37, hurt ? 20 : 46, 10, 8, RAMP.paper);
  villainHead(b, 12, 4, mood);
  return b;
}

export function buildVillainBust(mood: VillainMood = "idle"): PixelBuffer {
  const b = new PixelBuffer(BUST_W, BUST_H + 4);
  villainHead(b, 2, 1, mood);
  return b;
}

const EMBLEM_FACE = [
  "...kkkkkkk...", "...kkkkkkk...", "...rrrrrrr...", ".kkkkkkkkkkk.", "..ggggggggg..", "..gwwggwwgg..", "..gwkggwkgg..",
  "..ggggggggg..", "..kkkkkkkkk..", "...kkgggkk...", "...ggwwwgg...", "....ggggg....",
];

/** The villain's grinning face, used as the card back and as a decorative stamp. */
export const buildEmblem = (): PixelBuffer => drawGrid(EMBLEM_FACE, { k: C.ink, r: C.red, g: C.green, w: C.white });

/** Integer upscale (nearest) so a small grid can be stamped bigger. */
export function upscale(src: PixelBuffer, s: number): PixelBuffer {
  const out = new PixelBuffer(src.width * s, src.height * s);
  for (let j = 0; j < out.height; j++) for (let i = 0; i < out.width; i++) {
    const p = src.get(Math.floor(i / s), Math.floor(j / s));
    if (p[3] > 0) out.set(i, j, p);
  }
  return out;
}
