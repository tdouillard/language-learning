import type { Sprite } from "pixi.js";
import { Graphics } from "pixi.js";
import { Pen } from "../../../engine/pixel";
import { NEON, NIGHT, buildHeart, buildHudStrip, buildPanel } from "./art";
import type { Scene } from "./scene";

const HEART_X = 4;
const HEART_STEP = 11;
const HEART_Y = 2;
const BAR_X = 44;
const BAR_PAD = 1;
const BAR_Y = 4;
const BAR_H = 4;
const CHIP_W = 44;
const CHIP_MARGIN = 6;
const SCORE_W = 24;
const GAP = 12;
const MIN_BAR = 24;
const LOW_FRACTION = 0.25;
const COMBO_MIN = 2;
const FONT_SIZE = 8;
const COMBO_Y_GAP = 3;
const DIM = 0.25;

export interface HudLayout {
  heartX: number; heartStep: number; heartY: number;
  barX: number; barW: number; barY: number;
  scoreX: number; chipX: number; chipW: number;
}

/** Hearts | time bar | score | language chip; the bar shrinks on narrow (portrait) screens. */
export function hudLayout(width: number, maxBarWidth: number): HudLayout {
  const chipX = width - CHIP_W - CHIP_MARGIN;
  const scoreX = chipX - GAP - SCORE_W;
  const barMax = scoreX - GAP - BAR_X - 2 * BAR_PAD;
  return {
    heartX: HEART_X, heartStep: HEART_STEP, heartY: HEART_Y, barX: BAR_X,
    barW: Math.max(MIN_BAR, Math.min(maxBarWidth, barMax)), barY: BAR_Y, scoreX, chipX, chipW: CHIP_W,
  };
}

/** Pixel check / cross marks so correctness never depends on colour alone. */
const CHECK: readonly (readonly [number, number])[] = [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]];
const CROSS: readonly (readonly [number, number])[] = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [4, 0], [3, 1], [1, 3], [0, 4]];
const MARK_BACK_ALPHA = 0.75;

/** Draw a check (ok) or cross mark with its top-left at (x, y); it is 9*scale x 7*scale including the backing. */
export function drawMark(pen: Pen, ok: boolean, x: number, y: number, scale: number): void {
  pen.rect("#0b0b1e", x - scale, y - scale, 9 * scale, 7 * scale, MARK_BACK_ALPHA);
  for (const [dx, dy] of ok ? CHECK : CROSS) pen.rect(ok ? NEON.lime : NEON.red, x + dx * scale, y + dy * scale, scale, scale);
}

export interface HudOptions { width: number; lang: string; hearts: number; hudHeight: number; maxBarWidth: number }

/** Top strip: hearts, time bar, score, language chip and a combo readout. Built last so it sits on top. */
export class Hud {
  private readonly layout: HudLayout;
  private readonly hearts: Sprite[];
  private readonly bar = new Graphics();
  private readonly pen = new Pen(this.bar);
  private readonly score;
  private readonly combo;

  constructor(scene: Scene, o: HudOptions) {
    this.layout = hudLayout(o.width, o.maxBarWidth);
    const H = this.layout;
    scene.sprite(scene.tex(buildHudStrip(o.width, o.hudHeight)));
    const heart = scene.tex(buildHeart());
    this.hearts = Array.from({ length: o.hearts }, (_, i) => scene.sprite(heart, H.heartX + i * H.heartStep, H.heartY));
    scene.sprite(scene.tex(buildPanel(H.barW + 2, 6, NIGHT)), H.barX - 1, H.barY - 3);
    scene.sprite(scene.tex(buildPanel(H.chipW, 8, NIGHT)), H.chipX - 1, 1);
    const chip = scene.text(FONT_SIZE, NEON.cyan);
    chip.text = o.lang.toUpperCase();
    chip.position.set(H.chipX + 6, 2);
    this.score = scene.text(FONT_SIZE, NEON.yellow);
    this.score.position.set(H.scoreX, 2);
    this.combo = scene.text(FONT_SIZE, NEON.magenta);
    this.combo.position.set(HEART_X, o.hudHeight + COMBO_Y_GAP);
    scene.view.addChild(this.bar);
  }

  update(heartsLeft: number, score: number, timeFraction: number, combo: number): void {
    const H = this.layout;
    this.hearts.forEach((h, i) => { h.alpha = i < heartsLeft ? 1 : DIM; });
    this.score.text = String(score).padStart(4, "0");
    this.combo.text = combo >= COMBO_MIN ? `x${combo}` : "";
    const f = Math.min(1, Math.max(0, timeFraction));
    const w = Math.round(H.barW * f);
    this.bar.clear();
    this.pen.rect(f <= LOW_FRACTION ? NEON.red : NEON.lime, H.barX + BAR_PAD, H.barY, w, BAR_H);
    this.pen.rect("#ffffff", H.barX + BAR_PAD, H.barY, w, 1, 0.33);
  }
}

/** Small filled progress bar (patience, torch, boss hp); the caller clears its Graphics each frame. */
export function drawBar(pen: Pen, x: number, y: number, w: number, h: number, fraction: number, color: string): void {
  pen.rect("#0b0b1e", x - 1, y - 1, w + 2, h + 2);
  pen.rect("#1b1b3a", x, y, w, h);
  const fw = Math.round(w * Math.min(1, Math.max(0, fraction)));
  pen.rect(color, x, y, fw, h);
  pen.rect("#ffffff", x, y, fw, 1, 0.35);
}
