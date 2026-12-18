import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ChoiceItem, ItemResult } from "../../types";

export interface TimedChoiceConfig {
  hearts: number;
  /** Fuse length for the first prompt; shrinks by `shrinkMs` per streak step down to `minMs`. */
  baseMs: number;
  minMs: number;
  shrinkMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface ChoiceFeedback { choice: number; correct: boolean; msLeft: number; points: number }
export type TimedChoicePhase = "asking" | "feedback" | "over";

/** Fuse length for the current streak. Pure, so it can be tested and tuned from data. */
export const fuseMs = (cfg: TimedChoiceConfig, combo: number): number => Math.max(cfg.minMs, cfg.baseMs - cfg.shrinkMs * combo);

/** Content-agnostic: a prompt with options, a fuse that burns down, wrong or late answers cost a heart. Options are shuffled per prompt. */
export class TimedChoiceLogic {
  private queue: ChoiceItem[] = [];
  private _item!: ChoiceItem;
  private _options: string[] = [];
  private _answer = 0;
  private _phase: TimedChoicePhase = "asking";
  private _feedback: ChoiceFeedback | null = null;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _serial = 0;
  private limit = 0;
  private left = 0;
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly ChoiceItem[],
    private readonly cfg: TimedChoiceConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("TimedChoiceLogic needs at least one item");
    this._hearts = cfg.hearts;
    this.next();
  }

  get item(): ChoiceItem { return this._item; }
  get options(): readonly string[] { return this._options; }
  get answer(): number { return this._answer; }
  get phase(): TimedChoicePhase { return this._phase; }
  get feedback(): ChoiceFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get fuseFraction(): number { return this.left / this.limit; }
  get fuseLeftMs(): number { return Math.max(0, this.left); }
  get isOver(): boolean { return this._phase === "over"; }

  choose(index: number): boolean | null {
    if (this._phase !== "asking" || index < 0 || index >= this._options.length) return null;
    return this.resolve(index);
  }

  update(dtMs: number): void {
    if (this._phase === "asking") {
      this.left -= dtMs;
      if (this.left <= 0) this.resolve(-1);
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private resolve(choice: number): boolean {
    const correct = choice === this._answer;
    const ms = Math.round(this.limit - Math.max(0, this.left));
    const { state, points } = applyAnswer(this._score, correct, this.fuseFraction, this.scoring);
    this._score = state;
    if (!correct) this._hearts--;
    this.results.push({ itemId: this._item.id, correct, ms });
    this._feedback = { choice, correct, points, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
    return correct;
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this.next();
    this._phase = "asking";
  }

  private next(): void {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this._item && this.queue[this.queue.length - 1] === this._item) this.queue.reverse();
    }
    this._item = this.queue.pop() as ChoiceItem;
    const order = shuffle(this._item.options.map((_, i) => i), this.rng);
    this._options = order.map((i) => this._item.options[i]);
    this._answer = order.indexOf(this._item.answer);
    this.limit = fuseMs(this.cfg, this._score.combo);
    this.left = this.limit;
    this._serial++;
  }
}
