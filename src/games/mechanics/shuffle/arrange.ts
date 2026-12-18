import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult, SequenceItem } from "../../types";

export interface ArrangeConfig {
  hearts: number;
  itemMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
  reshuffleTries: number;
}

export interface ArrangeFeedback { correct: boolean; msLeft: number; points: number }
export type ArrangePhase = "arranging" | "feedback" | "over";

const sameOrder = (a: readonly string[], b: readonly string[]): boolean => a.every((t, i) => t === b[i]);

/**
 * Reorder fragments: tokens are shown shuffled (the "pool"), the player places them one by one into
 * the strip. Placing the last one checks the answer. Equal tokens are interchangeable.
 */
export class ArrangeLogic {
  private queue: SequenceItem[] = [];
  private left: number;
  private _phase: ArrangePhase = "arranging";
  private _item: SequenceItem;
  private _pool: string[] = [];
  private _slots: number[] = [];
  private _feedback: ArrangeFeedback | null = null;
  private _serial = 0;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly SequenceItem[],
    private readonly cfg: ArrangeConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("ArrangeLogic needs at least one item");
    this._hearts = cfg.hearts;
    this.left = cfg.itemMs;
    this._item = this.next();
  }

  get item(): SequenceItem { return this._item; }
  get phase(): ArrangePhase { return this._phase; }
  get feedback(): ArrangeFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get isOver(): boolean { return this._phase === "over"; }
  get timeFraction(): number { return this.left / this.cfg.itemMs; }
  /** Shuffled tokens; a pool index is stable for the whole item. */
  get pool(): readonly string[] { return this._pool; }
  /** Pool indices in the order they were placed. */
  get slots(): readonly number[] { return this._slots; }
  get placedCount(): number { return this._slots.length; }
  get complete(): boolean { return this._slots.length === this._pool.length; }
  isUsed(poolIndex: number): boolean { return this._slots.includes(poolIndex); }
  /** Pool indices still available. */
  get remaining(): number[] { return this._pool.map((_, i) => i).filter((i) => !this.isUsed(i)); }
  /** Strip content to show: the player's placement, or the right answer once revealed. */
  get shown(): string[] {
    return this._feedback && !this._feedback.correct ? [...this._item.tokens] : this._slots.map((i) => this._pool[i]);
  }

  /** Place pool token `poolIndex` in the next free slot. Returns false when not accepted. */
  place(poolIndex: number): boolean {
    if (this._phase !== "arranging" || poolIndex < 0 || poolIndex >= this._pool.length || this.isUsed(poolIndex)) return false;
    this._slots.push(poolIndex);
    if (this.complete) this.resolve();
    return true;
  }

  /** Take back the token in strip position `slot` (and every token placed after it). */
  remove(slot: number): boolean {
    if (this._phase !== "arranging" || slot < 0 || slot >= this._slots.length) return false;
    this._slots.splice(slot);
    return true;
  }

  undo(): boolean { return this.remove(this._slots.length - 1); }

  update(dtMs: number): void {
    if (this._phase === "arranging") {
      this.left -= dtMs;
      if (this.left <= 0) this.resolve();
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private resolve(): void {
    const placed = this._slots.map((i) => this._pool[i]);
    const correct = this.complete && sameOrder(placed, this._item.tokens);
    const ms = Math.round(this.cfg.itemMs - Math.max(0, this.left));
    const { state, points } = applyAnswer(this._score, correct, this.timeFraction, this.scoring);
    this._score = state;
    if (!correct) this._hearts--;
    this.results.push({ itemId: this._item.id, correct, ms });
    this._feedback = { correct, points, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0) {
      this._phase = "over";
      return;
    }
    this._item = this.next();
    this.left = this.cfg.itemMs;
    this._phase = "arranging";
  }

  private next(): SequenceItem {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this._item && this.queue[this.queue.length - 1] === this._item) this.queue.reverse();
    }
    const item = this.queue.pop() as SequenceItem;
    this._serial++;
    this._slots = [];
    this._pool = this.shuffled(item.tokens);
    return item;
  }

  /** Shuffle, retrying so the pool does not start already solved (when a different order exists). */
  private shuffled(tokens: readonly string[]): string[] {
    let out = shuffle(tokens, this.rng);
    for (let t = 0; t < this.cfg.reshuffleTries && sameOrder(out, tokens); t++) out = shuffle(tokens, this.rng);
    return out;
  }
}
