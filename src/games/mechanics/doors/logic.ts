import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import type { Rng } from "../../engine/rng";
import type { ItemResult } from "../../types";
import { RoundQueue } from "../round-queue/queue";

export interface DoorsConfig {
  hearts: number;
  /** Torch burn time per room (ms): the player must open a door before it goes out. */
  torchMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface DoorItem { id: string; prompt: string; options: string[]; answer: number }
export interface DoorFeedback { choice: number; correct: boolean; msLeft: number; points: number }
export type DoorsPhase = "choosing" | "feedback" | "over";

/** Content-agnostic dungeon: each room shows a prompt and one door per option; only the right door is safe. */
export class DoorsLogic {
  private readonly queue: RoundQueue<DoorItem>;
  private _item: DoorItem;
  private _phase: DoorsPhase = "choosing";
  private _cursor: number;
  private _torch: number;
  private _feedback: DoorFeedback | null = null;
  private _hearts: number;
  private _depth = 1;
  private _score: ScoreState = initialScore();
  private _serial = 1;
  readonly results: ItemResult[] = [];

  constructor(items: readonly DoorItem[], private readonly cfg: DoorsConfig, private readonly scoring: ScoringConfig, rng: Rng) {
    this.queue = new RoundQueue(items, rng);
    this._item = this.queue.next();
    this._hearts = cfg.hearts;
    this._torch = cfg.torchMs;
    this._cursor = Math.floor((this._item.options.length - 1) / 2);
  }

  get item(): DoorItem { return this._item; }
  get phase(): DoorsPhase { return this._phase; }
  get cursor(): number { return this._cursor; }
  get torchFraction(): number { return Math.max(0, this._torch / this.cfg.torchMs); }
  get feedback(): DoorFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  /** Room number (1-based); grows with every cleared room. */
  get depth(): number { return this._depth; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get isOver(): boolean { return this._phase === "over"; }

  move(dx: number): void {
    this._cursor = Math.max(0, Math.min(this._item.options.length - 1, this._cursor + dx));
  }

  /** Open door `i`: returns whether it was the right one, or null when input is not accepted. */
  open(i: number): boolean | null {
    if (this._phase !== "choosing" || i < 0 || i >= this._item.options.length) return null;
    this._cursor = i;
    return this.resolve(i);
  }

  update(dtMs: number): void {
    if (this._phase === "choosing") {
      this._torch -= dtMs;
      if (this._torch <= 0) this.resolve(-1); // the torch died: counts as wrong
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private resolve(choice: number): boolean {
    const correct = choice === this._item.answer;
    const ms = Math.round(this.cfg.torchMs - Math.max(0, this._torch));
    const { state, points } = applyAnswer(this._score, correct, this.torchFraction, this.scoring);
    this._score = state;
    if (!correct) this._hearts--;
    this.results.push({ itemId: this._item.id, correct, ms });
    this._feedback = { choice, correct, points, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
    return correct;
  }

  private advance(): void {
    const cleared = this._feedback?.correct ?? false;
    this._feedback = null;
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this._item = this.queue.next();
    this._serial++;
    if (cleared) this._depth++;
    this._torch = this.cfg.torchMs;
    this._cursor = Math.min(this._cursor, this._item.options.length - 1);
    this._phase = "choosing";
  }
}
