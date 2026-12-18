import type { Pen } from "../../../engine/pixel";
import type { Rng } from "../../../engine/rng";
import type { Rect } from "./draw";
import { LOOK } from "./look";

interface Drop { x: number; y: number; rect: Rect }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; smoke: boolean; size: number }
const OK_COLOURS = ["#ffb347", "#f5d28a", "#8be0a0", "#ffffff"];
const BAD_COLOURS = ["#f06a76", "#b3202f"];

/** Rain in windows, cigarette smoke and feedback sparks. With `enabled` false nothing is ever spawned (reduced motion). */
export class NoirFx {
  private drops: Drop[] = [];
  private parts: Particle[] = [];
  private sources: { x: number; y: number }[] = [];
  private clock = 0;

  constructor(private readonly rng: Rng, private readonly enabled: boolean) {}

  get count(): number { return this.drops.length + this.parts.length; }

  rainIn(rect: Rect): void {
    if (!this.enabled) return;
    const n = Math.max(2, Math.round(rect.w * rect.h * LOOK.rain.perPanelArea));
    for (let i = 0; i < n; i++) this.drops.push({ x: rect.x + this.rng() * rect.w, y: rect.y + this.rng() * rect.h, rect });
  }

  smokeAt(x: number, y: number): void { if (this.enabled) this.sources.push({ x, y }); }

  burst(x: number, y: number, ok: boolean): void {
    if (!this.enabled) return;
    const s = LOOK.spark;
    const colours = ok ? OK_COLOURS : BAD_COLOURS;
    const n = ok ? s.okCount : s.badCount;
    for (let k = 0; k < n; k++) {
      this.parts.push({
        x, y, vx: (this.rng() - 0.5) * 2 * s.spread, vy: -(this.rng() * s.rand + s.lift),
        life: s.lifeMs, maxLife: s.lifeMs, color: colours[k % colours.length], smoke: false, size: 1,
      });
    }
  }

  update(dtMs: number): void {
    if (!this.enabled) return;
    const r = LOOK.rain;
    for (const d of this.drops) {
      d.y += r.speedPerMs * dtMs;
      d.x += r.speedPerMs * r.slant * dtMs;
      if (d.y > d.rect.y + d.rect.h) { d.y = d.rect.y; d.x = d.rect.x + this.rng() * d.rect.w; }
      if (d.x > d.rect.x + d.rect.w) d.x = d.rect.x;
    }
    const s = LOOK.smoke;
    this.clock += dtMs;
    while (this.clock >= s.everyMs) {
      this.clock -= s.everyMs;
      for (const src of this.sources) {
        this.parts.push({
          x: src.x + this.rng() * s.jitter, y: src.y, vx: (this.rng() - 0.5) * s.drift, vy: -s.risePerMs,
          life: s.lifeMs, maxLife: s.lifeMs, color: s.color, smoke: true, size: s.minSize + Math.floor(this.rng() * s.varSize),
        });
      }
    }
    for (const p of this.parts) {
      p.life -= dtMs; p.x += p.vx * dtMs; p.y += p.vy * dtMs;
      if (!p.smoke) p.vy += LOOK.spark.gravityPerMs2 * dtMs;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
  }

  draw(pen: Pen): void {
    for (const d of this.drops) for (let i = 0; i < LOOK.rain.len; i++) pen.rect(LOOK.rain.color, d.x - i * LOOK.rain.slant, d.y - i, 1, 1, LOOK.rain.alpha * (1 - i / (LOOK.rain.len + 1)));
    for (const p of this.parts) {
      if (p.smoke) pen.rect(p.color, p.x, p.y, p.size, p.size, (p.life / p.maxLife) * LOOK.smoke.alpha);
      else {
        const a = Math.min(1, p.life / LOOK.spark.fadeMs);
        pen.rect(p.color, p.x, p.y - 1, 1, 3, a);
        pen.rect(p.color, p.x - 1, p.y, 3, 1, a);
      }
    }
  }
}
