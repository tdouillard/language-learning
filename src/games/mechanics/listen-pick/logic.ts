import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult, ListenChooseItem } from "../../types";

export interface ListenPickConfig {
  hearts: number;
  patienceMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface Feedback { choice: number; correct: boolean; msLeft: number; points: number }
export type ListenPickPhase = "asking" | "feedback" | "over";

/** Content-agnostic, render-free logic: a prompt is heard, the player picks an option before patience runs out. */
export class ListenPickLogic {
  private queue: ListenChooseItem[] = [];
  private patience: number;
  private _phase: ListenPickPhase = "asking";
  private _item: ListenChooseItem;
  private _feedback: Feedback | null = null;
  private _serial = 0;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly ListenChooseItem[],
    private readonly cfg: ListenPickConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("ListenPickLogic needs at least one item");
    this._hearts = cfg.hearts;
    this.patience = cfg.patienceMs;
    this._item = this.draw();
  }

  get item(): ListenChooseItem { return this._item; }
  get phase(): ListenPickPhase { return this._phase; }
  get feedback(): Feedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  /** Increments for every new customer; renderers use it to trigger the spoken prompt once. */
  get serial(): number { return this._serial; }
  get patienceFraction(): number { return this.patience / this.cfg.patienceMs; }
  get isOver(): boolean { return this._phase === "over"; }

  /** Player picks option `index`. Returns correctness, or null when input is not accepted. */
  choose(index: number): boolean | null {
    if (this._phase !== "asking" || index < 0 || index >= this._item.options.length) return null;
    return this.resolve(index);
  }

  update(dtMs: number): void {
    if (this._phase === "asking") {
      this.patience -= dtMs;
      if (this.patience <= 0) this.resolve(-1); // customer left: counts as wrong
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  /** Force the game to end (time ran out). */
  end(): void { this._phase = "over"; }

  private resolve(choice: number): boolean {
    const correct = choice === this._item.answer;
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

  /** Items cycle in reshuffled rounds; never the same customer twice in a row when avoidable. */
  private draw(): ListenChooseItem {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this._item && this.queue[this.queue.length - 1] === this._item) this.queue.reverse();
    }
    this._serial++;
    return this.queue.pop() as ListenChooseItem;
  }
}
