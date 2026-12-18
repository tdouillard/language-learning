import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult } from "../../types";

export interface RoundConfig {
  hearts: number;
  patienceMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface Feedback { choice: number; correct: boolean; msLeft: number; points: number }
export type RoundPhase = "asking" | "feedback" | "over";

/**
 * Content-agnostic, render-free "one prompt, pick one of N options" round engine.
 * A wrong pick (or running out of patience) costs a heart; the game ends when hearts run out.
 * Items cycle in reshuffled rounds, never repeating back-to-back when avoidable.
 */
export class ChoiceRound<T extends { id: string }> {
  private queue: T[] = [];
  private patience: number;
  private _phase: RoundPhase = "asking";
  private _item: T;
  private _feedback: Feedback | null = null;
  private _serial = 0;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly T[],
    private readonly answerOf: (item: T) => number,
    private readonly countOf: (item: T) => number,
    protected readonly cfg: RoundConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("A round needs at least one item");
    this._hearts = cfg.hearts;
    this.patience = cfg.patienceMs;
    this._item = this.draw();
  }

  get item(): T { return this._item; }
  get phase(): RoundPhase { return this._phase; }
  get feedback(): Feedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  /** Increments for every new prompt; renderers use it to refresh once. */
  get serial(): number { return this._serial; }
  get patienceFraction(): number { return this.patience / this.cfg.patienceMs; }
  get isOver(): boolean { return this._phase === "over"; }
  get answer(): number { return this.answerOf(this._item); }

  /** Returns correctness, or null when input is not accepted (feedback phase / bad index). */
  choose(index: number): boolean | null {
    if (this._phase !== "asking" || index < 0 || index >= this.countOf(this._item)) return null;
    return this.resolve(index);
  }

  update(dtMs: number): void {
    if (this._phase === "asking") {
      this.patience -= dtMs;
      if (this.patience <= 0) this.resolve(-1);
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private resolve(choice: number): boolean {
    const correct = choice === this.answerOf(this._item);
    const ms = Math.round(this.cfg.patienceMs - Math.max(0, this.patience));
    const { state, points } = applyAnswer(this._score, correct, this.patienceFraction, this.scoring);
    this._score = state;
    if (!correct) this._hearts--;
    this.results.push({ itemId: this._item.id, correct, ms });
    this._feedback = { choice, correct, points, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
    return correct;
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0) {
      this._phase = "over";
      return;
    }
    this._item = this.draw();
    this.patience = this.cfg.patienceMs;
    this._phase = "asking";
  }

  private draw(): T {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this._item && this.queue[this.queue.length - 1] === this._item) this.queue.reverse();
    }
    this._serial++;
    return this.queue.pop() as T;
  }
}
