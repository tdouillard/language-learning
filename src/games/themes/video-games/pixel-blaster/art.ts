import { PixelBuffer, drawGrid } from "../../../engine/pixelart";
import { buildNebula, buildStarTile, fillGradient } from "../_shared/backdrop";
import { CYAN, GOLD, INK, MAGENTA, NEON, ORANGE, STEEL, VIOLET, WHITE, rampLegend, shadeN } from "../_shared/art";
import { ENEMY_SIZE, SHIP_SIZE, laneCenter } from "./layout";
import type { BlasterLayout } from "./layout";

type Ramp = readonly string[];

/** Hand-authored "Chomper": 11 body rows + 3 leg rows per animation frame (o outline, d/m/l/h shade, e eye, p pupil). */
const CHOMPER = [
  ".....oooooo.....", "...ooohhhllloo..", "..ohhhllllmmmmo.", ".ohhllllmmmmmmdo", ".olleellmmeemmdo", ".ollppllmmppmmdo",
  ".olllllmmmmmmddo", ".ommoeoeoeommddo", ".oddmmmmmmddddo.", "..oodddddddddoo.", "...oooooooooo...",
] as const;
const CHOMPER_LEGS = [
  ["..oo.o....o.oo..", ".od.od....do.do.", ".oo.oo....oo.oo."],
  ["...o.oo..oo.o...", "..od.do..od.do..", "..oo.oo..oo.oo.."],
] as const;

const buildChomper = (ramp: Ramp, frame: number): PixelBuffer =>
  drawGrid([...CHOMPER, ...CHOMPER_LEGS[frame & 1]], rampLegend(ramp), ENEMY_SIZE.w, ENEMY_SIZE.h);

/** Squid: shaded dome head, big eyes, waving tentacles. */
function buildSquid(ramp: Ramp, frame: number): PixelBuffer {
  const b = new PixelBuffer(ENEMY_SIZE.w, ENEMY_SIZE.h);
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 3 + ((i + frame) & 1);
    b.rect(x - 1, 8, 4, 6, INK);
    b.rect(x, 8, 2, 5, ramp[1]);
    b.rect(x, 8, 1, 5, ramp[2]);
  }
  shadeN(b, 1, 0, 14, 11, ramp, true);
  b.rect(4, 4, 3, 4, WHITE); b.rect(9, 4, 3, 4, WHITE);
  b.rect(5, 5, 2, 3, INK); b.rect(10, 5, 2, 3, INK);
  b.rect(5, 5, 1, 1, WHITE); b.rect(10, 5, 1, 1, WHITE);
  return b;
}

/** Crab-bug: boxy shell, waving claws, antennae. */
function buildCrab(ramp: Ramp, frame: number): PixelBuffer {
  const b = new PixelBuffer(ENEMY_SIZE.w, ENEMY_SIZE.h);
  b.rect(5, 0, 1, 4, INK); b.rect(10, 0, 1, 4, INK);
  b.set(5, 0, ramp[3]); b.set(10, 0, ramp[3]);
  for (let i = 0; i < 3; i++) { b.rect(4 + i * 3, 11, 1, 3, INK); b.rect(5 + i * 3 - frame, 12, 1, 2, INK); }
  shadeN(b, 0, 2 + (frame & 1), 4, 6, ramp, true);
  shadeN(b, 12, 4 - (frame & 1), 4, 6, ramp, true);
  shadeN(b, 3, 3, 10, 8, ramp, false);
  b.rect(5, 5, 2, 3, WHITE); b.rect(9, 5, 2, 3, WHITE);
  b.rect(6, 6, 1, 2, INK); b.rect(10, 6, 1, 2, INK);
  b.rect(6, 9, 4, 1, INK);
  return b;
}

const ENEMY_BUILDERS = [buildChomper, buildSquid, buildCrab] as const;

/** Enemy for a lane: shape cycles with the lane, colour ramp too, so lanes are told apart by form and hue. */
export const buildEnemy = (lane: number, ramp: Ramp, frame: number): PixelBuffer =>
  ENEMY_BUILDERS[lane % ENEMY_BUILDERS.length](ramp, frame);

/** Original "Needle" fighter: swept wings, shaded hull, gold canopy and twin thrusters. */
export function buildShip(): PixelBuffer {
  const b = new PixelBuffer(SHIP_SIZE.w, SHIP_SIZE.h);
  shadeN(b, 0, 7, 15, 5, VIOLET, false);
  shadeN(b, 0, 6, 3, 7, MAGENTA, false);
  shadeN(b, 12, 6, 3, 7, MAGENTA, false);
  shadeN(b, 3, 11, 2, 3, ORANGE, false);
  shadeN(b, 10, 11, 2, 3, ORANGE, false);
  shadeN(b, 4, 2, 7, 10, STEEL, false);
  shadeN(b, 5, 0, 5, 5, CYAN, true);
  shadeN(b, 6, 4, 3, 5, GOLD, true);
  b.rect(7, 5, 1, 2, WHITE);
  return b;
}

export const buildBulletTrail = (): readonly string[] => [NEON.cyan, "#b8f6ff", WHITE];

const SKY = ["#05051a", "#0b0b1e", "#14142c", "#1b1b3a"];
const NEBULA = ["#2e2e6b", "#5b3fd1", "#a01f8f"];
const STAR_COLORS = ["#8a8aa8", "#ffffff", "#00e5ff", "#ff2bd6"];
const FAR_STARS = { w: 160, h: 160, count: 46 } as const;
const NEAR_STARS = { w: 128, h: 128, count: 16 } as const;

export const buildFarStars = (): PixelBuffer => buildStarTile(FAR_STARS.w, FAR_STARS.h, 11, FAR_STARS.count, STAR_COLORS.slice(0, 2));
export const buildNearStars = (): PixelBuffer => buildStarTile(NEAR_STARS.w, NEAR_STARS.h, 97, NEAR_STARS.count, STAR_COLORS);

const DASH = 4;
const GUIDE = "#1f1f4c";

/** Dithered space, nebula, a shaded planet and moon, lane guides and the red danger line above the ship. */
export function buildBackdrop(l: BlasterLayout): PixelBuffer {
  const b = new PixelBuffer(l.width, l.height);
  fillGradient(b, l.hud, l.height, SKY, 1.4);
  b.blit(buildNebula(l.width, l.height - l.hud, 5, NEBULA, 0.55), 0, l.hud);
  shadeN(b, -Math.round(l.width * 0.12), l.height - Math.round(l.height * 0.2), Math.round(l.width * 0.55), Math.round(l.height * 0.4), VIOLET, true, "#2e2e6b");
  shadeN(b, l.width - 36, l.hud + 34, 18, 18, STEEL, true, "#2e2e6b");
  b.rect(l.width - 30, l.hud + 38, 3, 3, STEEL[1]); b.rect(l.width - 25, l.hud + 44, 2, 2, STEEL[1]);
  for (let i = 1; i < l.columns; i++) {
    const x = Math.round(i * l.laneW);
    for (let y = l.fieldTop; y < l.shipY; y += DASH * 2) b.rect(x, y, 1, DASH, GUIDE);
  }
  for (let x = 0; x < l.width; x += DASH * 2) b.rect(x, l.shipY - 2, DASH, 1, NEON.red);
  return b;
}

/** Ship-lane marker drawn under the ship so the lane it fires up is always visible. */
export const laneGuideX = (l: BlasterLayout, lane: number): number => laneCenter(l, lane);
