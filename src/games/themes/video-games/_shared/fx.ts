import type { Pen } from "../../../engine/pixel";
import type { Rng } from "../../../engine/rng";

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; big: boolean }

/** Visual constants of the spark shower (gameplay tuning lives in config/games.json). */
const LIFE_MS = 570;
const FADE_MS = 200;
const SPREAD = 0.036;
const LIFT = 0.024;
const RAND = 0.096;
const GRAVITY = 0.00025;
const BIG_EVERY = 4;

export const SPARKS_OK = ["#fff200", "#ffffff", "#39ff14", "#00e5ff"];
export const SPARKS_BAD = ["#ff3860", "#ff9aa8", "#ff9100"];

/** Spark particles. Disabled entirely (no particles at all) under reduced motion. */
export class Fx {
  private parts: Particle[] = [];

  constructor(private readonly rng: Rng, private readonly enabled: boolean) {}

  get count(): number { return this.parts.length; }

  burst(x: number, y: number, colors: readonly string[], n: number, power = 1): void {
    if (!this.enabled) return;
    for (let k = 0; k < n; k++) {
      this.parts.push({
        x, y, vx: (this.rng() - 0.5) * 2 * SPREAD * power, vy: -(this.rng() * RAND + LIFT) * power,
        life: LIFE_MS, color: colors[k % colors.length], big: k % BIG_EVERY === 0,
      });
    }
  }

  update(dtMs: number): void {
    for (const p of this.parts) {
      p.life -= dtMs;
      p.x += p.vx * dtMs;
      p.y += p.vy * dtMs;
      p.vy += GRAVITY * dtMs;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
  }

  draw(pen: Pen): void {
    for (const p of this.parts) {
      const a = Math.min(1, p.life / FADE_MS);
      pen.rect(p.color, p.x, p.y - 1, 1, 3, a);
      pen.rect(p.color, p.x - 1, p.y, 3, 1, a);
      if (p.big) pen.rect("#ffffff", p.x, p.y, 1, 1, a);
    }
  }
}
