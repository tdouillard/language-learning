import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { buildBackdrop } from "../../src/games/themes/thriller/vault-cracker/art";
import { buildLayout } from "../../src/games/themes/thriller/vault-cracker/layout";
import type { VaultTuning } from "../../src/games/themes/thriller/vault-cracker/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const T = TUNING["vault-cracker"] as unknown as VaultTuning;
const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;

describe("vault-cracker layout", () => {
  for (const res of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
    const label = `${res.width}x${res.height}`;
    for (const n of [1, 5, 12]) {
      it(`fits ${n} dials, the lever and the attempt pips at ${label}`, () => {
        const L = buildLayout(res.width, res.height, T, n);
        expect(L.dials).toHaveLength(n);
        L.dials.forEach((d, i) => {
          expect(inside(d, res.width, res.height)).toBe(true);
          expect(d.y).toBeGreaterThan(L.vault.y);
          expect(d.y + d.h).toBeLessThan(L.lever.y);
          if (i > 0) expect(d.x).toBeGreaterThanOrEqual(L.dials[i - 1].x + L.dials[i - 1].w + T.dialGap);
        });
        expect(inside(L.lever, res.width, res.height)).toBe(true);
        expect(L.lever.w).toBeGreaterThanOrEqual(44);
        expect(L.pips).toHaveLength(T.maxAttempts);
        L.pips.forEach((p) => expect(inside(p, res.width, res.height)).toBe(true));
      });
    }
  }

  it("keeps the note above the vault and the patience bar under the note", () => {
    const L = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 4);
    expect(L.note.y).toBeGreaterThanOrEqual(L.hud);
    expect(L.patience.y).toBeGreaterThanOrEqual(L.note.y + L.note.h);
    expect(L.vault.y).toBeGreaterThan(L.patience.y + L.patience.h);
  });

  it("backdrop builds at full size", () => {
    const L = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 4);
    const b = buildBackdrop(L);
    expect([b.width, b.height]).toEqual([L.width, L.height]);
    expect(b.opaqueCount()).toBeGreaterThan(L.width * L.height * 0.5);
  });
});
