import { Container, Graphics, Sprite, Text } from "pixi.js";
import type { Texture } from "pixi.js";
import { Pen } from "../../../engine/pixel";
import type { PixelBuffer } from "../../../engine/pixelart";
import { bufferToTexture } from "../../../engine/pixeltexture";
import type { GameContext } from "../../../types";
import { drawTimeBar, hudLayout } from "./hud";
import { buildBadge, buildHudStrip, buildPanel } from "./kitchen-art";
import { CREAM_TEXT, GOLD_TEXT } from "./palette";

const MONO = "monospace";
const TIME_PANEL = ["#2a1a0e", "#3a2412"];
const CHIP_PANEL = ["#3a2412", "#5a3a20"];
const HUD_HEIGHT = 12;
const HUD_TEXT_Y = 2;
const HUD_TEXT_SIZE = 8;
const CHIP_TEXT_X = 6;
const TIME_PANEL_H = 6;
const CHIP_PANEL_H = 8;
const DEAD_HEART_ALPHA = 0.25;

export const makeText = (size: number, fill: string = CREAM_TEXT): Text =>
  new Text({ text: "", style: { fontFamily: MONO, fontWeight: "bold", fontSize: size, fill } });

/** Owns every texture a game builds, so destroy() cannot leak GPU memory. */
export class TextureBag {
  private owned: Texture[] = [];

  tex(buf: PixelBuffer): Texture {
    const t = bufferToTexture(buf);
    this.owned.push(t);
    return t;
  }

  sprite(src: PixelBuffer | Texture, x = 0, y = 0): Sprite {
    const s = new Sprite("data" in src ? this.tex(src) : src);
    s.position.set(x, y);
    return s;
  }

  destroy(): void {
    this.owned.forEach((t) => t.destroy(true));
    this.owned = [];
  }
}

export interface HudTuning { hearts: number; timerBarWidth: number; lowPatience: number; heartTexture: Texture; badgeless?: boolean }

/** Hearts | time bar | score | language chip, identical to Order Up!'s strip. */
export class KitchenHud {
  private readonly hearts: Sprite[];
  private readonly score: Text;
  private readonly top = new Graphics();
  private readonly pen = new Pen(this.top);
  private readonly layout: ReturnType<typeof hudLayout>;

  constructor(view: Container, private readonly ctx: GameContext, bag: TextureBag, private readonly t: HudTuning) {
    const H = hudLayout(ctx.width, t.timerBarWidth);
    this.layout = H;
    view.addChild(bag.sprite(buildHudStrip(ctx.width, HUD_HEIGHT)));
    this.hearts = Array.from({ length: t.hearts }, (_, i) => {
      const s = bag.sprite(t.heartTexture, H.heartX + i * H.heartStep, H.heartY);
      view.addChild(s);
      return s;
    });
    view.addChild(bag.sprite(buildPanel(H.barW + 2, TIME_PANEL_H, TIME_PANEL), H.barX - 1, H.barY - 3));
    this.score = makeText(HUD_TEXT_SIZE, GOLD_TEXT);
    this.score.position.set(H.scoreX, HUD_TEXT_Y);
    const chip = makeText(HUD_TEXT_SIZE);
    chip.text = ctx.lang.toUpperCase();
    chip.position.set(H.chipX + CHIP_TEXT_X, HUD_TEXT_Y);
    view.addChild(bag.sprite(buildPanel(H.chipW, CHIP_PANEL_H, CHIP_PANEL), H.chipX - 1, 1), chip, this.score, this.top);
  }

  update(hearts: number, score: number): void {
    this.top.clear();
    drawTimeBar(this.pen, this.layout, this.ctx.timer.fraction, this.ctx.timer.fraction <= this.t.lowPatience);
    this.hearts.forEach((h, i) => { h.alpha = i < hearts ? 1 : DEAD_HEART_ALPHA; });
    this.score.text = String(score).padStart(4, "0");
  }
}

/** Number badge (1..9) used on bins and pieces so keyboard shortcuts are visible. */
export const numberBadge = (bag: TextureBag, size: number): Texture => bag.tex(buildBadge(size));

/**
 * Swipes must reach the canvas as pointer events; the engine host only declares `touch-action: manipulation`.
 * Games that need a drag gesture opt the canvas in (taps keep working either way).
 */
export function allowTouchDrag(): void {
  const canvas = typeof document === "undefined" ? null : document.querySelector<HTMLCanvasElement>(".game-host canvas");
  if (canvas) canvas.style.touchAction = "none";
}
