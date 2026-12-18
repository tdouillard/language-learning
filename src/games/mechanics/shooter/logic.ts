import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import type { Rng } from "../../engine/rng";
import type { ItemResult } from "../../types";
import { RoundQueue } from "../round-queue/queue";

export interface ShooterConfig {
  hearts: number;
  /** Time (ms) for a wave to fall from the top to the ship line, shortened by the combo. */
  fallMs: number;
  minFallMs: number;
  fallSpeedUpMs: number;
  /** Bullet speed in field heights per ms. */
  bulletSpeedPerMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface ShooterItem { id: string; prompt: string; options: string[]; answer: number; audio?: string }
export interface Bullet { lane: number; y: number }
export interface ShotFeedback { lane: number; correct: boolean; msLeft: number; points: number }
export type ShooterPhase = "falling" | "feedback" | "over";

/**
 * Content-agnostic shooter: one enemy per option falls down its lane; the one shot the player fires
 * flies up the chosen lane and resolves the wave. Field coordinates: y 0 = top spawn, 1 = ship line.
 */
export class ShooterLogic {
  private readonly queue: RoundQueue<ShooterItem>;
  private _item: ShooterItem;
  private _phase: ShooterPhase = "falling";
  private _enemyY = 0;
  private _bullet: Bullet | null = null;
  private _lane: number;
  private _feedback: ShotFeedback | null = null;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _serial = 1;
  private elapsed = 0;
  private fall: number;
  readonly results: ItemResult[] = [];

  constructor(items: readonly ShooterItem[], private readonly cfg: ShooterConfig, private readonly scoring: ScoringConfig, rng: Rng) {
    this.queue = new RoundQueue(items, rng);
    this._item = this.queue.next();
    this._hearts = cfg.hearts;
    this._lane = Math.floor((this._item.options.length - 1) / 2);
    this.fall = cfg.fallMs;
  }

  get item(): ShooterItem { return this._item; }
  get phase(): ShooterPhase { return this._phase; }
  get enemyY(): number { return this._enemyY; }
  get bullet(): Bullet | null { return this._bullet; }
  get shipLane(): number { return this._lane; }
  get feedback(): ShotFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get laneCount(): number { return this._item.options.length; }
  get isOver(): boolean { return this._phase === "over"; }

  move(dx: number): void {
    if (this._phase === "over") return;
    this._lane = Math.max(0, Math.min(this.laneCount - 1, this._lane + dx));
  }

  /** Put the ship under `lane` (clamped); used by grid-aware key moves. */
  setLane(lane: number): void {
    if (this._phase === "over") return;
    this._lane = Math.max(0, Math.min(this.laneCount - 1, lane));
  }

  /** Fire up `lane` (default: where the ship is). False while a bullet is in flight or the wave is resolved. */
  fire(lane = this._lane): boolean {
    if (this._phase !== "falling" || this._bullet || lane < 0 || lane >= this.laneCount) return false;
    this._lane = lane;
    this._bullet = { lane, y: 1 };
    return true;
  }

  update(dtMs: number): void {
    if (this._phase === "falling") {
      this.elapsed += dtMs;
      this._enemyY += dtMs / this.fall;
      if (this._bullet) this._bullet.y -= this.cfg.bulletSpeedPerMs * dtMs;
      if (this._bullet && this._bullet.y <= this._enemyY) this.resolve(this._bullet.lane);
      else if (this._enemyY >= 1) this.resolve(-1); // the wave reached the ship: counts as wrong
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private resolve(lane: number): void {
    const correct = lane === this._item.answer;
    const left = 1 - Math.min(1, this._enemyY);
    const { state, points } = applyAnswer(this._score, correct, left, this.scoring);
    this._score = state;
    if (!correct) this._hearts--;
    this._enemyY = Math.min(1, this._enemyY);
    this._bullet = null;
    this.results.push({ itemId: this._item.id, correct, ms: Math.round(this.elapsed) });
    this._feedback = { lane, correct, points, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this._item = this.queue.next();
    this._serial++;
    this._enemyY = 0;
    this.elapsed = 0;
    this.fall = Math.max(this.cfg.minFallMs, this.cfg.fallMs - this.cfg.fallSpeedUpMs * this._score.combo);
    this._lane = Math.min(this._lane, this.laneCount - 1);
    this._phase = "falling";
  }
}
