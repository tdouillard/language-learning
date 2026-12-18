import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult } from "../../types";
import { RoundQueue } from "../round-queue/queue";

export interface ChainConfig {
  hearts: number;
  /** Mistakes tolerated in one chain before it breaks (costs a heart). */
  maxMistakes: number;
  chainBaseMs: number;
  chainPerTokenMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
  /** Re-shuffle attempts to avoid presenting the answer already in order. */
  shuffleTries: number;
}

export interface ChainItem { id: string; tokens: string[] }
export type ChainPhase = "building" | "feedback" | "over";
export type PickVerdict = "ok" | "bad" | null;
export interface ChainFeedback { correct: boolean; broke: boolean; msLeft: number }

/**
 * Content-agnostic chain: the tokens of a sequence are dealt shuffled as blocks; picking the block that
 * is next in the correct order extends the chain (combo up), a wrong pick resets the combo.
 */
export class ChainLogic {
  private readonly queue: RoundQueue<ChainItem>;
  private _item: ChainItem;
  private _order: number[] = [];
  private _used: boolean[] = [];
  private _placed = 0;
  private _mistakes = 0;
  private _phase: ChainPhase = "building";
  private _feedback: ChainFeedback | null = null;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _serial = 1;
  private elapsed = 0;
  private budget = 0;
  readonly results: ItemResult[] = [];

  constructor(items: readonly ChainItem[], private readonly cfg: ChainConfig, private readonly scoring: ScoringConfig, private readonly rng: Rng) {
    this.queue = new RoundQueue(items.filter((i) => i.tokens.length > 0), rng);
    this._item = this.queue.next();
    this._hearts = cfg.hearts;
    this.deal();
  }

  get item(): ChainItem { return this._item; }
  /** Block `b` shows `blockText(b)`; the dealt order is a permutation of the item's token indices. */
  get blockCount(): number { return this._order.length; }
  blockText(b: number): string { return this._item.tokens[this._order[b]]; }
  isUsed(b: number): boolean { return this._used[b] ?? false; }
  /** Block index placed in chain slot `s` (or -1 while the slot is empty). */
  get placedBlocks(): readonly number[] { return this._slots; }
  get placed(): number { return this._placed; }
  get mistakes(): number { return this._mistakes; }
  get phase(): ChainPhase { return this._phase; }
  get feedback(): ChainFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get timeFraction(): number { return Math.max(0, 1 - this.elapsed / this.budget); }
  get isOver(): boolean { return this._phase === "over"; }
  private _slots: number[] = [];

  /** Pick block `b`. Blocks whose text equals the next expected token are all accepted (repeated words). */
  pick(b: number): PickVerdict {
    if (this._phase !== "building" || b < 0 || b >= this._order.length || this._used[b]) return null;
    const expected = this._item.tokens[this._placed];
    if (this.blockText(b) !== expected) {
      this._mistakes++;
      this._score = applyAnswer(this._score, false, 0, this.scoring).state;
      if (this._mistakes > this.cfg.maxMistakes) this.finish(false, true);
      return "bad";
    }
    this._used[b] = true;
    this._slots.push(b);
    this._placed++;
    this._score = applyAnswer(this._score, true, this.timeFraction, this.scoring).state;
    if (this._placed >= this._order.length) this.finish(this._mistakes === 0, false);
    return "ok";
  }

  update(dtMs: number): void {
    if (this._phase === "building") {
      this.elapsed += dtMs;
      if (this.elapsed >= this.budget) this.finish(false, true);
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private finish(correct: boolean, broke: boolean): void {
    if (broke) this._hearts--;
    this.results.push({ itemId: this._item.id, correct, ms: Math.round(Math.min(this.elapsed, this.budget)) });
    this._feedback = { correct, broke, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this._item = this.queue.next();
    this._serial++;
    this.deal();
    this._phase = "building";
  }

  private deal(): void {
    const n = this._item.tokens.length;
    const identity = Array.from({ length: n }, (_, i) => i);
    let order = shuffle(identity, this.rng);
    for (let t = 0; t < this.cfg.shuffleTries && n > 1 && this.inOrder(order); t++) order = shuffle(identity, this.rng);
    this._order = order;
    this._used = order.map(() => false);
    this._slots = [];
    this._placed = 0;
    this._mistakes = 0;
    this.elapsed = 0;
    this.budget = this.cfg.chainBaseMs + this.cfg.chainPerTokenMs * n;
  }

  private inOrder(order: readonly number[]): boolean {
    return order.every((v, i) => this._item.tokens[v] === this._item.tokens[i]);
  }
}
