import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ErrorSpotItem, ItemResult } from "../../types";

export interface ErrorSpotConfig {
  hearts: number;
  patienceMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface SpotFeedback { choice: number; correct: boolean; msLeft: number; points: number }
export type ErrorSpotPhase = "asking" | "feedback" | "over";

/** Content-agnostic: several statements, exactly one is wrong; the player points at it before patience runs out. */
export class ErrorSpotLogic {
  private queue: ErrorSpotItem[] = [];
  private _item!: ErrorSpotItem;
  private _sentences: string[] = [];
  private _wrong = 0;
  private _phase: ErrorSpotPhase = "asking";
  private _feedback: SpotFeedback | null = null;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _serial = 0;
  private patience: number;
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly ErrorSpotItem[],
    private readonly cfg: ErrorSpotConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("ErrorSpotLogic needs at least one item");
    this._hearts = cfg.hearts;
    this.patience = cfg.patienceMs;
    this.next();
  }

  get item(): ErrorSpotItem { return this._item; }
  /** Statements in display order (shuffled per line-up). */
  get sentences(): readonly string[] { return this._sentences; }
  /** Display index of the wrong statement. */
  get wrong(): number { return this._wrong; }
  get phase(): ErrorSpotPhase { return this._phase; }
  get feedback(): SpotFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get patienceFraction(): number { return this.patience / this.cfg.patienceMs; }
  get isOver(): boolean { return this._phase === "over"; }

  choose(index: number): boolean | null {
    if (this._phase !== "asking" || index < 0 || index >= this._sentences.length) return null;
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
    const correct = choice === this._wrong;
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
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this.next();
    this.patience = this.cfg.patienceMs;
    this._phase = "asking";
  }

  private next(): void {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this._item && this.queue[this.queue.length - 1] === this._item) this.queue.reverse();
    }
    this._item = this.queue.pop() as ErrorSpotItem;
    const order = shuffle(this._item.sentences.map((_, i) => i), this.rng);
    this._sentences = order.map((i) => this._item.sentences[i]);
    this._wrong = order.indexOf(this._item.wrong);
    this._serial++;
  }
}
