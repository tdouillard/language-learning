import { describe, expect, it } from "vitest";
import { ENGINE_CONFIG, TUNING } from "../../src/games/config";
import { runnerLayout, gateX } from "../../src/games/themes/video-games/article-runner/layout";
import type { RunnerTuning } from "../../src/games/themes/video-games/article-runner/layout";
import { bossLayout } from "../../src/games/themes/video-games/boss-typer/layout";
import { keyboardRows } from "../../src/games/mechanics/typer/logic";
import type { BossTuning } from "../../src/games/themes/video-games/boss-typer/layout";
import { doorsLayout } from "../../src/games/themes/video-games/dungeon-doors/layout";
import type { DoorsTuning } from "../../src/games/themes/video-games/dungeon-doors/layout";
import { chainLayout } from "../../src/games/themes/video-games/combo-chain/layout";
import type { ChainTuning } from "../../src/games/themes/video-games/combo-chain/layout";
import { bubbleLayout } from "../../src/games/themes/comics/speech-bubble/layout";
import type { BubbleTuning } from "../../src/games/themes/comics/speech-bubble/layout";
import { memoryLayout } from "../../src/games/themes/comics/villain-memory/layout";
import type { MemoryTuning } from "../../src/games/themes/comics/villain-memory/layout";
import { rescueLayout } from "../../src/games/themes/comics/letter-rescue/layout";
import type { RescueTuning } from "../../src/games/themes/comics/letter-rescue/layout";
import type { Rect } from "../../src/games/themes/thriller/_shared/layout";

const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
const overlap = (a: Rect, b: Rect) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
const orientations = [ENGINE_CONFIG.landscape, ENGINE_CONFIG.portrait];

describe("video-games layouts fit the screen", () => {
  for (const res of orientations) {
    const label = `${res.width}x${res.height}`;
    it(`article-runner: platforms stay in the frame and the gate starts off-screen at ${label}`, () => {
      const T = TUNING["article-runner"] as unknown as RunnerTuning;
      const L = runnerLayout(res.width, res.height, T, 3);
      expect(L.rows).toHaveLength(3);
      L.rows.forEach((r) => expect(r.y).toBeGreaterThanOrEqual(L.hud));
      expect(inside({ x: L.heroX, y: L.groundY - L.heroH, w: L.heroW, h: L.heroH }, res.width, res.height)).toBe(true);
      expect(gateX(L, 0)).toBeGreaterThanOrEqual(res.width);
      expect(gateX(L, 1)).toBeGreaterThanOrEqual(L.heroX + L.heroW);
    });
    it(`boss-typer: sign, boss, slots and keyboard fit at ${label}`, () => {
      const T = TUNING["boss-typer"] as unknown as BossTuning;
      const cols = res.height > res.width ? T.keyColsPortrait : T.keyColsLandscape;
      const rows = keyboardRows([], cols);
      const L = bossLayout(res.width, res.height, T, 9, rows);
      expect(inside(L.sign, res.width, res.height)).toBe(true);
      expect(inside(L.boss, res.width, res.height)).toBe(true);
      L.slots.forEach((s) => expect(inside(s, res.width, res.height)).toBe(true));
      L.keys.flat().forEach((k) => expect(inside(k, res.width, res.height)).toBe(true));
      L.keys.flat().forEach((k, i, all) => all.slice(i + 1).forEach((o) => expect(overlap(k, o)).toBe(false)));
      expect(L.hp.y).toBeGreaterThan(L.boss.y);
    });
    it(`dungeon-doors: doors and plaques fit with the sign on top at ${label}`, () => {
      const T = TUNING["dungeon-doors"] as unknown as DoorsTuning;
      const L = doorsLayout(res.width, res.height, T, 3);
      expect(L.doors).toHaveLength(3);
      L.doors.forEach((d, i) => {
        expect(inside(d, res.width, res.height)).toBe(true);
        expect(inside(L.plaques[i], res.width, res.height)).toBe(true);
        expect(L.plaques[i].y).toBeGreaterThan(L.torch.y + L.torch.h);
      });
    });
    it(`combo-chain: rail, timer and pool fit at ${label}`, () => {
      const T = TUNING["combo-chain"] as unknown as ChainTuning;
      const L = chainLayout(res.width, res.height, T, 7, 10);
      expect(L.rail).toHaveLength(7);
      expect(L.pool).toHaveLength(7);
      [...L.rail, ...L.pool].forEach((r) => expect(inside(r, res.width, res.height)).toBe(true));
      expect(L.pool[0].y).toBeGreaterThan(L.timer.y);
    });
    it(`speech-bubble: bubble, patience and answer boxes fit at ${label}`, () => {
      const T = TUNING["speech-bubble"] as unknown as BubbleTuning;
      const L = bubbleLayout(res.width, res.height, T, 3);
      expect(inside(L.bubble, res.width, res.height)).toBe(true);
      L.boxes.forEach((b, i) => {
        expect(inside(b, res.width, res.height)).toBe(true);
        L.boxes.slice(i + 1).forEach((o) => expect(overlap(b, o)).toBe(false));
      });
      expect(L.patience.y).toBeGreaterThan(L.bubble.y);
      expect(L.boxes[0].y).toBeGreaterThan(L.patience.y + L.patience.h);
    });
    it(`villain-memory: card grid fits for a full board at ${label}`, () => {
      const T = TUNING["villain-memory"] as unknown as MemoryTuning;
      const L = memoryLayout(res.width, res.height, T);
      expect(L.cells).toHaveLength(T.pairsPerBoard * 2);
      L.cells.forEach((c, i) => {
        expect(inside(c, res.width, res.height)).toBe(true);
        L.cells.slice(i + 1).forEach((o) => expect(overlap(c, o)).toBe(false));
      });
    });
    it(`letter-rescue: progress strip, lanes and hero fit at ${label}`, () => {
      const T = TUNING["letter-rescue"] as unknown as RescueTuning;
      const L = rescueLayout(res.width, res.height, T, portraitLanes(res.width, res.height, T), 10);
      L.progress.forEach((r) => expect(inside(r, res.width, res.height)).toBe(true));
      const h = L.hero(0);
      expect(inside(h, res.width, res.height)).toBe(true);
      expect(L.catchY).toBeGreaterThan(L.laneTop);
    });
  }
});

/** Lanes follow the same rule as the scene: portrait uses lanesPortrait, landscape lanesLandscape. */
function portraitLanes(w: number, h: number, T: RescueTuning): number {
  return h > w ? T.lanesPortrait : T.lanesLandscape;
}
