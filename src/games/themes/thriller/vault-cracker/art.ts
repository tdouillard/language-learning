import { PixelBuffer } from "../../../engine/pixelart";
import { buildVignette, buildWall } from "../_shared/art";
import type { VaultLayout } from "./layout";

/** Night wall and vignette behind the vault door. */
export function buildBackdrop(L: VaultLayout): PixelBuffer {
  const b = new PixelBuffer(L.width, L.height);
  b.blit(buildWall(L.width, L.height, L.hud, L.horizon), 0, 0);
  b.blit(buildVignette(L.width, L.height, L.hud), 0, 0);
  return b;
}
