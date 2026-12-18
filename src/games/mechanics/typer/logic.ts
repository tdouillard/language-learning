import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import type { Rng } from "../../engine/rng";
import type { ItemResult } from "../../types";
import { RoundQueue } from "../round-queue/queue";

export interface TyperConfig {
  hearts: number;
  bossHp: number;
  /** Boss hit points removed by one cleanly typed word. */
  damage: number;
  wordBaseMs: number;
  wordPerCharMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export interface TyperItem { id: string; prompt: string; target: string }
export type TyperPhase = "typing" | "feedback" | "over";
export type KeyVerdict = "hit" | "miss" | null;
export interface WordFeedback { correct: boolean; timedOut: boolean; msLeft: number; points: number; damage: number }

/** Content-agnostic typer: every cleanly typed word damages the boss; a missed or timed-out word costs a heart. */
export class TyperLogic {
  private readonly queue: RoundQueue<TyperItem>;
  private _item: TyperItem;
  private _word: string;
  private _phase: TyperPhase = "typing";
  private _typed = 0;
  private _mistakes = 0;
  private _hp: number;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _feedback: WordFeedback | null = null;
  private _serial = 1;
  private elapsed = 0;
  private budget: number;
  readonly results: ItemResult[] = [];

  constructor(items: readonly TyperItem[], private readonly cfg: TyperConfig, private readonly scoring: ScoringConfig, rng: Rng) {
    this.queue = new RoundQueue(items.filter((i) => i.target.trim().length > 0), rng);
    this._item = this.queue.next();
    this._word = this._item.target.trim().toLowerCase();
    this._hp = cfg.bossHp;
    this._hearts = cfg.hearts;
    this.budget = this.wordBudget();
  }

  get item(): TyperItem { return this._item; }
  /** Normalised target the player must reproduce. */
  get word(): string { return this._word; }
  get typed(): number { return this._typed; }
  get mistakes(): number { return this._mistakes; }
  get phase(): TyperPhase { return this._phase; }
  get hp(): number { return this._hp; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get feedback(): WordFeedback | null { return this._feedback; }
  get serial(): number { return this._serial; }
  get timeFraction(): number { return Math.max(0, 1 - this.elapsed / this.budget); }
  get won(): boolean { return this._hp <= 0; }
  get isOver(): boolean { return this._phase === "over"; }
  /** Next character the player has to type, or "" when the word is complete. */
  get expected(): string { return this._word[this._typed] ?? ""; }

  /** One keystroke. "hit" advances the word, "miss" is a mistake, null = not accepted. */
  type(ch: string): KeyVerdict {
    if (this._phase !== "typing" || ch.length === 0) return null;
    if (ch.toLowerCase() !== this.expected) { this._mistakes++; return "miss"; }
    this._typed++;
    if (this._typed >= this._word.length) this.resolve(false);
    return "hit";
  }

  update(dtMs: number): void {
    if (this._phase === "typing") {
      this.elapsed += dtMs;
      if (this.elapsed >= this.budget) this.resolve(true);
    } else if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private wordBudget(): number { return this.cfg.wordBaseMs + this.cfg.wordPerCharMs * this._word.length; }

  private resolve(timedOut: boolean): void {
    const correct = !timedOut && this._mistakes === 0;
    const { state, points } = applyAnswer(this._score, correct, this.timeFraction, this.scoring);
    this._score = state;
    const damage = correct ? this.cfg.damage : 0;
    this._hp = Math.max(0, this._hp - damage);
    if (timedOut) this._hearts--; // the boss strikes when the word is not finished in time
    this.results.push({ itemId: this._item.id, correct, ms: Math.round(Math.min(this.elapsed, this.budget)) });
    this._feedback = { correct, timedOut, points, damage, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0 || this._hp <= 0) { this._phase = "over"; return; }
    this._item = this.queue.next();
    this._word = this._item.target.trim().toLowerCase();
    this._serial++;
    this._typed = 0;
    this._mistakes = 0;
    this.elapsed = 0;
    this.budget = this.wordBudget();
    this._phase = "typing";
  }
}

/** Characters outside a-z that appear in the targets (diacritics, hyphen, space...), sorted and unique. */
export function extraKeys(items: readonly TyperItem[]): string[] {
  const out = new Set<string>();
  for (const it of items) for (const ch of it.target.trim().toLowerCase()) if (!/[a-z]/.test(ch)) out.add(ch);
  return [...out].sort();
}

const QWERTY = "qwertyuiopasdfghjklzxcvbnm";

/** On-screen keyboard rows: QWERTY letters then the extra characters, `cols` keys per row. */
export function keyboardRows(extras: readonly string[], cols: number): string[][] {
  const keys = [...QWERTY, ...extras];
  const rows = Math.ceil(keys.length / cols);
  const per = Math.ceil(keys.length / rows);
  return Array.from({ length: rows }, (_, r) => keys.slice(r * per, (r + 1) * per));
}
