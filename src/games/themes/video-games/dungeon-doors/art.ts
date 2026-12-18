import type { PixelBuffer } from "../../../engine/pixelart";
import { buildSkyline } from "../_shared/backdrop";
import { GOLD, LIME, NEON, NIGHT, RED, VIOLET, buildPanel } from "../_shared/art";
import type { DoorsLayout } from "./layout";

export type DoorState = "idle" | "good" | "bad";
const DOOR_RAMP = { idle: VIOLET, good: LIME, bad: RED } as const;
const HANDLE_W = 2;
const HANDLE_H = 4;

/** Wooden-looking door in a neon tint for the state, with a gold handle; the caller places it at (x - 1, y - 1). */
export function buildDoor(w: number, h: number, state: DoorState): PixelBuffer {
  const b = buildPanel(w, h, DOOR_RAMP[state]);
  b.rect(w - HANDLE_W - 3, Math.floor(h / 2), HANDLE_W, HANDLE_H, GOLD[3]);
  return b;
}

/** Dungeon wall backdrop. */
export const buildWall = (L: DoorsLayout): PixelBuffer => buildSkyline(L.width, L.height, 5, NIGHT, NEON.cyan, VIOLET);
