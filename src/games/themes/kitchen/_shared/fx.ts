import type { Pen } from "../../../engine/pixel";
import type { Rng } from "../../../engine/rng";

export interface FxTuning {
  steamEveryMs: number; steamLifeMs: number; steamRisePerMs: number;
  sparkLifeMs: number; sparkSpread: number; sparkLift: number; sparkRand: number; gravityPerMs2: number;
  sparksCorrect: number; sparksWrong: number;
}

interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number; steam: boolean }

const SPARKS_OK = ["#ffd166", "#fff6d8", "#7bc950", "#ffffff"];
const SPARKS_BAD = ["#e63946", "#8e1f22"];
const STEAM = "#e8eef8";
const STEAM_MIN = 2;
const STEAM_VAR = 2;
const STEAM_ALPHA = 0.6;
const STEAM_DRIFT = 0.02;
const STEAM_JITTER = 10;
const SPARK_FADE_MS = 200;

/** Steam over the pot and feedback sparks. Disabled (no particles at all) under reduced motion. */
export class Fx {
  private parts: Particle[] = [];
  private clock = 0;

  constructor(private readonly t: FxTuning, private readonly rng: Rng, private readonly enabled: boolean) {}

  get count(): number { return this.parts.length; }

  burst(x: number, y: number, ok: boolean): void {
    if (!this.enabled) return;
    const colours = ok ? SPARKS_OK : SPARKS_BAD;
    const n = ok ? this.t.sparksCorrect : this.t.sparksWrong;
    for (let k = 0; k < n; k++) {
      this.parts.push({
        x, y, vx: (this.rng() - 0.5) * 2 * this.t.sparkSpread, vy: -(this.rng() * this.t.sparkRand + this.t.sparkLift),
        life: this.t.sparkLifeMs, maxLife: this.t.sparkLifeMs, color: colours[k % colours.length], size: 1, steam: false,
      });
    }
  }

  update(dtMs: number, steamX: number, steamY: number): void {
    if (this.enabled) {
      this.clock += dtMs;
      while (this.clock >= this.t.steamEveryMs) {
        this.clock -= this.t.steamEveryMs;
        this.parts.push({
          x: steamX + this.rng() * STEAM_JITTER, y: steamY, vx: (this.rng() - 0.5) * STEAM_DRIFT, vy: -this.t.steamRisePerMs,
          life: this.t.steamLifeMs, maxLife: this.t.steamLifeMs, color: STEAM, size: STEAM_MIN + Math.floor(this.rng() * STEAM_VAR), steam: true,
        });
      }
    }
    for (const p of this.parts) {
      p.life -= dtMs;
      p.x += p.vx * dtMs;
      p.y += p.vy * dtMs;
      if (!p.steam) p.vy += this.t.gravityPerMs2 * dtMs;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
  }

  draw(pen: Pen): void {
    for (const p of this.parts) {
      if (p.steam) {
        pen.rect(p.color, p.x, p.y, p.size, p.size, (p.life / p.maxLife) * STEAM_ALPHA);
      } else {
        const a = Math.min(1, p.life / SPARK_FADE_MS);
        pen.rect(p.color, p.x, p.y - 1, 1, 3, a);
        pen.rect(p.color, p.x - 1, p.y, 3, 1, a);
      }
    }
  }
}
