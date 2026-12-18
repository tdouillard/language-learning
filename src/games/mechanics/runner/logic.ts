import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import type { Rng } from "../../engine/rng";
import type { ItemResult } from "../../types";
import { RoundQueue } from "../round-queue/queue";

export interface RunnerConfig {
  hearts: number;
  /** Time (ms) for a gate of platforms to travel from spawn to the runner, shortened by the combo. */
  approachMs: number;
  minApproachMs: number;
  approachSpeedUpMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface RunnerItem { id: string; prompt: string; options: string[]; answer: number }
export interface RunFeedback { choice: number; correct: boolean; msLeft: number; totalMs: number; points: number }
export type RunnerPhase = "running" | "feedback" | "over";

/**
 * Content-agnostic runner: a gate of platforms (one per option) scrolls toward the runner. The player
 * commits to one platform before it arrives; the verdict lands when the gate reaches the runner.
 */
export class RunnerLogic {
  private readonly queue: RoundQueue<RunnerItem>;
  private _item: RunnerItem;
  private _phase: RunnerPhase = "running";
  private _progress = 0;
  private _chosen: number | null = null;
  private _cursor: number;
  private _feedback: RunFeedback | null = null;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _serial = 1;
  private elapsed = 0;
  private chosenAt = 0;
  private chosenLeft = 0;
  private approach: number;
  readonly results: ItemResult[] = [];

  constructor(items: readonly RunnerItem[], private readonly cfg: RunnerConfig, private readonly scoring: ScoringConfig, rng: Rng) {
    this.queue = new RoundQueue(items, rng);
    this._item = this.queue.next();
    this._hearts = cfg.hearts;
    this._cursor = Math.floor((this._item.options.length - 1) / 2);
    this.approach = cfg.approachMs;
  }

  get item(): RunnerItem { return this._item; }
  get phase(): RunnerPhase { return this._phase; }
  /** 0 = just spawned, 1 = at the runner. */
  get progress(): number { return this._progress; }
  get chosen(): number | null { return this._chosen; }
  get cursor(): number { return this._cursor; }
  get feedback(): RunFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get approachMs(): number { return this.approach; }
  get optionCount(): number { return this._item.options.length; }
  get isOver(): boolean { return this._phase === "over"; }

  /** Keyboard cursor over the platforms (top = 0). */
  move(dy: number): void {
    this._cursor = Math.max(0, Math.min(this.optionCount - 1, this._cursor + dy));
  }

  /** Commit to platform `i`. One commitment per gate; null when not accepted. */
  choose(i: number): boolean {
    if (this._phase !== "running" || this._chosen !== null || i < 0 || i >= this.optionCount) return false;
    this._chosen = i;
    this._cursor = i;
    this.chosenAt = this.elapsed;
    this.chosenLeft = 1 - this._progress;
    return true;
  }

  update(dtMs: number): void {
    if (this._phase === "running") {
      this.elapsed += dtMs;
      this._progress = Math.min(1, this._progress + dtMs / this.approach);
      if (this._progress >= 1) this.resolve();
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private resolve(): void {
    const choice = this._chosen ?? -1;
    const correct = choice === this._item.answer;
    const { state, points } = applyAnswer(this._score, correct, correct ? this.chosenLeft : 0, this.scoring);
    this._score = state;
    if (!correct) this._hearts--;
    const total = correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs;
    this.results.push({ itemId: this._item.id, correct, ms: Math.round(this._chosen === null ? this.elapsed : this.chosenAt) });
    this._feedback = { choice, correct, points, msLeft: total, totalMs: total };
    this._phase = "feedback";
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this._item = this.queue.next();
    this._serial++;
    this._progress = 0;
    this._chosen = null;
    this.elapsed = 0;
    this.approach = Math.max(this.cfg.minApproachMs, this.cfg.approachMs - this.cfg.approachSpeedUpMs * this._score.combo);
    this._cursor = Math.min(this._cursor, this.optionCount - 1);
    this._phase = "running";
  }
}
