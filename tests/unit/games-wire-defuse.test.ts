import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { buildBackdrop, buildWire, cutPoint } from "../../src/games/themes/thriller/wire-defuse/art";
import { buildLayout } from "../../src/games/themes/thriller/wire-defuse/layout";
import type { WireDefuseTuning } from "../../src/games/themes/thriller/wire-defuse/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const T = TUNING["wire-defuse"] as unknown as WireDefuseTuning;
const overlap = (a: Rect, b: Rect) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;

describe("wire-defuse layout", () => {
  for (const res of [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait]) {
    const label = `${res.width}x${res.height}`;
    for (const n of [2, 3, 4]) {
      it(`fits ${n} tiles and wires without overlap at ${label}`, () => {
        const L = buildLayout(res.width, res.height, T, n);
        expect(L.tiles).toHaveLength(n);
        expect(L.wires).toHaveLength(n);
        expect(inside(L.note, res.width, res.height)).toBe(true);
        expect(L.note.y).toBeGreaterThanOrEqual(L.hud);
        L.tiles.forEach((tile, i) => {
          expect(inside(tile, res.width, res.height)).toBe(true);
          expect(tile.y).toBeGreaterThanOrEqual(L.note.y + L.note.h);
          for (let j = i + 1; j < n; j++) expect(overlap(tile, L.tiles[j])).toBe(false);
        });
      });
    }
    it(`keeps the fuse inside the prompt note at ${label}`, () => {
      const L = buildLayout(res.width, res.height, T, 3);
      expect(L.fuse.x).toBeGreaterThanOrEqual(L.note.x);
      expect(L.fuse.x + L.fuse.w).toBeLessThanOrEqual(L.note.x + L.note.w);
      expect(L.fuse.y + L.fuse.h).toBeLessThanOrEqual(L.note.y + L.note.h);
    });
  }

  it("uses a portrait spine and a landscape note-to-row fan", () => {
    expect(buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 3).spine).toBeNull();
    expect(buildLayout(ENGINE_CONFIG.portrait.width, ENGINE_CONFIG.portrait.height, T, 3).spine).not.toBeNull();
  });
});

describe("wire-defuse procedural art (pure buffers)", () => {
  const L = buildLayout(ENGINE_CONFIG.landscape.width, ENGINE_CONFIG.landscape.height, T, 3);
  it("backdrop is full-size and painted", () => {
    const b = buildBackdrop(L);
    expect([b.width, b.height]).toEqual([L.width, L.height]);
    expect(b.opaqueCount()).toBeGreaterThan(L.width * L.height * 0.5);
  });
  it("a severed wire has less ink than the intact one and the cut point lies on the wire", () => {
    const intact = buildWire(L, 0, T, false);
    const cut = buildWire(L, 0, T, true);
    expect(intact.opaqueCount()).toBeGreaterThan(50);
    expect(cut.opaqueCount()).toBeLessThan(intact.opaqueCount());
    const [x, y] = cutPoint(L, 0, T);
    expect(intact.get(Math.round(x), Math.round(y))[3]).toBeGreaterThan(0);
  });
});
