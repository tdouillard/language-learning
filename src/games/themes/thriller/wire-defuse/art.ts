import { PixelBuffer } from "../../../engine/pixelart";
import { buildPanel, buildVignette, buildWall } from "../_shared/art";
import { catenary, strokePath } from "../_shared/draw";
import { NAVY, PAPER, STEEL } from "../_shared/palette";
import type { WireDefuseLayout, WireDefuseTuning } from "./layout";

/** One colour ramp per wire, dark -> light, so neighbouring wires read apart without relying on colour alone (labels do the work). */
const WIRE_RAMPS: readonly (readonly string[])[] = [
  ["#3b0b10", "#7a1620", "#b3202f", "#f06a76"],
  ["#0f3a1c", "#1f7a34", "#3fb85a", "#8be0a0"],
  ["#8a4b0f", "#d98324", "#ffb347", "#f5d28a"],
  ["#16233f", "#3d5a99", "#6f8fcf", "#e5ecff"],
  ["#4a5060", "#7a7f8c", "#aab0bc", "#e5e5e5"],
];

/** Night wall, vignette and (portrait) the steel spine the wires plug into. */
export function buildBackdrop(L: WireDefuseLayout): PixelBuffer {
  const b = new PixelBuffer(L.width, L.height);
  b.blit(buildWall(L.width, L.height, L.hud, L.horizon), 0, 0);
  b.blit(buildVignette(L.width, L.height, L.hud), 0, 0);
  if (L.spine) b.blit(buildPanel(L.spine.w, L.spine.h, STEEL), L.spine.x - 1, L.spine.y - 1);
  return b;
}

/** Dark navy terminal the wire plugs into; the caller places it at (x - 1, y - 1). */
export const buildTile = (w: number, h: number): PixelBuffer => buildPanel(w, h, NAVY);

/** Paper note holding the prompt; the caller places it at (x - 1, y - 1). */
export const buildNote = (w: number, h: number): PixelBuffer => buildPanel(w, h, PAPER);

/** Full-size layer with wire `i` drawn intact, or severed in the middle when `cut` is true. */
export function buildWire(L: WireDefuseLayout, i: number, t: WireDefuseTuning, cut: boolean): PixelBuffer {
  const b = new PixelBuffer(L.width, L.height);
  const w = L.wires[i];
  const pts = catenary(w.from[0], w.from[1], w.to[0], w.to[1], t.wireSag, t.wireSteps);
  const ramp = WIRE_RAMPS[i % WIRE_RAMPS.length];
  if (!cut) {
    strokePath(b, pts, ramp, t.wireThickness);
  } else {
    const mid = Math.floor(t.wireSteps / 2);
    strokePath(b, pts.slice(0, mid), ramp, t.wireThickness);
    strokePath(b, pts.slice(mid + 1), ramp, t.wireThickness);
  }
  return b;
}

/** Centre of the cut gap, used as the spark origin. */
export const cutPoint = (L: WireDefuseLayout, i: number, t: WireDefuseTuning): [number, number] => {
  const w = L.wires[i];
  const pts = catenary(w.from[0], w.from[1], w.to[0], w.to[1], t.wireSag, t.wireSteps);
  return pts[Math.floor(t.wireSteps / 2)] as [number, number];
};
