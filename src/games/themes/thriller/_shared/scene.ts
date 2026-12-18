import { Container, Graphics, Sprite, Text } from "pixi.js";
import type { Texture } from "pixi.js";
import { Pen } from "../../../engine/pixel";
import { bufferToTexture } from "../../../engine/pixeltexture";
import { PixelBuffer } from "../../../engine/pixelart";
import { drawBar, HEART_GRID, icon } from "./draw";
import type { Rect } from "./draw";
import { LOOK } from "./look";
import { buildHudStrip, buildPanel } from "./art";
import { NIGHT, TEXT_LIGHT } from "./palette";
import type { GameContext } from "../../../types";

const FONT = "monospace";
const CHIP_TEXT_X = 6;
const CHIP_Y = 2;
const PANEL_PAD = 1;
const HEART_FADED_ALPHA = 0.25;

/** Owns the Pixi container, the per-frame pen layers and every texture the game creates. */
export class Scene {
  readonly view = new Container();
  readonly dyn = new Graphics();
  readonly pen = new Pen(this.dyn);
  readonly top = new Graphics();
  readonly topPen = new Pen(this.top);
  private owned: Texture[] = [];

  tex(buf: PixelBuffer): Texture {
    const t = bufferToTexture(buf);
    this.owned.push(t);
    return t;
  }

  sprite(source: PixelBuffer | Texture, x = 0, y = 0): Sprite {
    const s = new Sprite(source instanceof PixelBuffer ? this.tex(source) : source);
    s.position.set(x, y);
    return s;
  }

  text(size: number, fill: string): Text {
    return new Text({ text: "", style: { fontFamily: FONT, fontWeight: "bold", fontSize: size, fill } });
  }

  /** Wrapped text block, left aligned. */
  wrapped(size: number, fill: string, width: number): Text {
    const t = this.text(size, fill);
    t.style.wordWrap = true;
    t.style.wordWrapWidth = width;
    t.style.lineHeight = size + 1;
    return t;
  }

  add(...children: (Container | Graphics)[]): void { this.view.addChild(...children); }

  /** Remove and free a texture created at runtime (e.g. a string between two cards). */
  release(sprite: Sprite): void {
    this.view.removeChild(sprite);
    const t = sprite.texture;
    sprite.destroy();
    this.owned = this.owned.filter((o) => o !== t);
    t.destroy(true);
  }

  destroy(): void {
    this.view.destroy({ children: true });
    this.owned.forEach((t) => t.destroy(true));
    this.owned = [];
  }
}

export interface HudLayout { barX: number; barW: number; barY: number; scoreX: number; chipX: number }

export function hudLayout(width: number): HudLayout {
  const h = LOOK.hud;
  const chipX = width - h.chipW - h.chipMargin;
  const scoreX = chipX - h.gap - h.scoreW;
  const barW = Math.max(h.minBar, Math.min(h.maxBar, scoreX - h.gap - h.barX));
  return { barX: h.barX, barW, barY: h.barY, scoreX, chipX };
}

/** Hearts | time bar | score | language chip, drawn last so it sits above the scene. */
export class Hud {
  private readonly hearts: Sprite[];
  private readonly score: Text;
  private readonly L: HudLayout;

  constructor(private readonly s: Scene, private readonly ctx: GameContext, lives: number) {
    const h = LOOK.hud;
    this.L = hudLayout(ctx.width);
    s.add(s.sprite(buildHudStrip(ctx.width, h.height)));
    const heart = s.tex(icon(HEART_GRID));
    this.hearts = Array.from({ length: lives }, (_, i) => { const sp = s.sprite(heart, h.heartX + i * h.heartStep, h.heartY); s.add(sp); return sp; });
    s.add(s.sprite(buildPanel(this.L.barW + 2, h.barH + 2, [NIGHT[0], NIGHT[1]]), this.L.barX - PANEL_PAD - 1, this.L.barY - 2));
    s.add(s.sprite(buildPanel(h.chipW, h.height - 4, [NIGHT[1], NIGHT[2]]), this.L.chipX - 1, 1));
    const chip = s.text(8, TEXT_LIGHT);
    chip.text = ctx.lang.toUpperCase();
    chip.position.set(this.L.chipX + CHIP_TEXT_X, CHIP_Y);
    this.score = s.text(8, TEXT_LIGHT);
    this.score.position.set(this.L.scoreX, CHIP_Y);
    s.add(chip, this.score, s.top);
  }

  update(lives: number, score: number): void {
    this.hearts.forEach((hd, i) => { hd.alpha = i < lives ? 1 : HEART_FADED_ALPHA; });
    this.score.text = String(score).padStart(4, "0");
    const f = this.ctx.timer.fraction;
    this.s.top.clear();
    drawBar(this.s.topPen, this.L.barX + PANEL_PAD, this.L.barY, this.L.barW, LOOK.hud.barH, f, f <= LOOK.hud.low);
  }
}

export type { Rect };
