import { Container, Sprite, Text } from "pixi.js";
import type { Texture } from "pixi.js";
import { bufferToTexture } from "../../../engine/pixeltexture";
import type { PixelBuffer } from "../../../engine/pixelart";

export const FONT = "monospace";

/** Owns the view and every texture built for a game so `destroy` releases them all. */
export class Scene {
  readonly view = new Container();
  private readonly owned: Texture[] = [];

  tex(buf: PixelBuffer): Texture {
    const t = bufferToTexture(buf);
    this.owned.push(t);
    return t;
  }

  sprite(texture: Texture, x = 0, y = 0, parent: Container = this.view): Sprite {
    const s = new Sprite(texture);
    s.position.set(x, y);
    parent.addChild(s);
    return s;
  }

  text(size: number, fill: string, parent: Container = this.view): Text {
    const t = new Text({ text: "", style: { fontFamily: FONT, fontWeight: "bold", fontSize: size, fill } });
    parent.addChild(t);
    return t;
  }

  destroy(): void {
    this.view.destroy({ children: true });
    this.owned.forEach((t) => t.destroy(true));
  }
}

/** Set `text` and shrink it horizontally so it never exceeds `maxW` (long words on narrow screens). */
export function setFitted(t: Text, text: string, maxW: number): void {
  t.text = text;
  t.scale.set(1);
  if (t.width > maxW && t.width > 0) t.scale.set(maxW / t.width);
}

/** Endless wrap-around layer (two sprites side by side); a speed of 0 keeps it still (reduced motion). */
export class Parallax {
  private readonly a: Sprite;
  private readonly b: Sprite;
  private off = 0;

  constructor(
    scene: Scene, texture: Texture, private readonly x: number, private readonly y: number,
    private readonly horizontal: boolean, private readonly speedPerMs: number,
  ) {
    this.a = scene.sprite(texture);
    this.b = scene.sprite(texture);
    this.place();
  }

  update(dtMs: number): void {
    const size = this.horizontal ? this.a.texture.width : this.a.texture.height;
    this.off = (this.off + this.speedPerMs * dtMs) % size;
    this.place();
  }

  private place(): void {
    const o = Math.round(this.off);
    if (this.horizontal) {
      const w = this.a.texture.width;
      this.a.position.set(this.x - o, this.y);
      this.b.position.set(this.x - o + w, this.y);
    } else {
      const h = this.a.texture.height;
      this.a.position.set(this.x, this.y + o);
      this.b.position.set(this.x, this.y + o - h);
    }
  }
}
