import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult, SpellItem } from "../../types";

export interface DialsConfig {
  hearts: number;
  /** Combination checks allowed per word before the vault locks. */
  maxAttempts: number;
  itemMs: number;
  attemptFeedbackMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
}

export type DialsPhase = "turning" | "feedback" | "over";

const isLetter = (ch: string): boolean => /\p{L}/u.test(ch);

/** Sorted lower-case letters used by any target: the dials rotate through exactly these (no language knowledge needed). */
export function buildAlphabet(items: readonly SpellItem[]): string[] {
  const set = new Set<string>();
  for (const it of items) for (const ch of it.target.toLowerCase()) if (isLetter(ch)) set.add(ch);
  if (set.size < 2) ["a", "b"].forEach((c) => set.add(c));
  return [...set].sort((a, b) => a.localeCompare(b));
}

/**
 * Content-agnostic dial lock. Each letter of the target is a dial; non-letters (space, hyphen) are fixed.
 * The player rotates dials and submits the combination; a check marks each dial right or wrong.
 */
export class DialsLogic {
  readonly alphabet: string[];
  private queue: SpellItem[] = [];
  private _item!: SpellItem;
  private chars: string[] = [];
  private _locked: boolean[] = [];
  private _idx: number[] = [];
  private _cursor = 0;
  private _check: boolean[] | null = null;
  private checkLeft = 0;
  private _attempts = 0;
  private _phase: DialsPhase = "turning";
  private _solved = false;
  private feedbackLeft = 0;
  private patience: number;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _serial = 0;
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly SpellItem[],
    private readonly cfg: DialsConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("DialsLogic needs at least one item");
    this.alphabet = buildAlphabet(items);
    this._hearts = cfg.hearts;
    this.patience = cfg.itemMs;
    this.next();
  }

  get item(): SpellItem { return this._item; }
  get count(): number { return this.chars.length; }
  get locked(): readonly boolean[] { return this._locked; }
  get cursor(): number { return this._cursor; }
  get phase(): DialsPhase { return this._phase; }
  get solved(): boolean { return this._solved; }
  get check(): readonly boolean[] | null { return this._check; }
  get attemptsLeft(): number { return this.cfg.maxAttempts - this._attempts; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get patienceFraction(): number { return this.patience / this.cfg.itemMs; }
  get isOver(): boolean { return this._phase === "over"; }

  /** Letter currently shown on dial `i` (lower-case); the target letter once the word is revealed or solved. */
  letterAt(i: number): string {
    if (this._phase === "feedback" || this._locked[i]) return this.chars[i];
    return this.alphabet[this._idx[i]];
  }
  neighbour(i: number, dir: 1 | -1): string {
    return this.alphabet[(this._idx[i] + dir + this.alphabet.length) % this.alphabet.length];
  }
  get value(): string { return this.chars.map((_, i) => this.letterAt(i)).join(""); }

  private get canTurn(): boolean { return this._phase === "turning"; }

  rotate(i: number, dir: 1 | -1): boolean {
    if (!this.canTurn || i < 0 || i >= this.chars.length || this._locked[i]) return false;
    this._idx[i] = (this._idx[i] + dir + this.alphabet.length) % this.alphabet.length;
    this._cursor = i;
    return true;
  }

  moveCursor(dx: number): void {
    if (!this.canTurn) return;
    const n = this.chars.length;
    for (let step = 1; step <= n; step++) {
      const j = (this._cursor + dx * step + n * step) % n;
      if (!this._locked[j]) { this._cursor = j; return; }
    }
  }

  selectDial(i: number): void { if (this.canTurn && i >= 0 && i < this.chars.length && !this._locked[i]) this._cursor = i; }

  /** Type a letter straight onto the selected dial, then move on. */
  setChar(ch: string): boolean {
    const k = this.alphabet.indexOf(ch.toLowerCase());
    if (!this.canTurn || k < 0 || this._locked[this._cursor]) return false;
    this._idx[this._cursor] = k;
    this.moveCursor(1);
    return true;
  }

  /** Check the combination. Returns per-dial correctness, or null when not accepted. */
  submit(): boolean[] | null {
    if (!this.canTurn) return null;
    this._attempts++;
    const check = this.chars.map((c, i) => this._locked[i] || this.alphabet[this._idx[i]] === c);
    this._check = check;
    this.checkLeft = this.cfg.attemptFeedbackMs;
    if (check.every(Boolean)) this.resolve(true);
    else if (this.attemptsLeft <= 0) this.resolve(false);
    return check;
  }

  update(dtMs: number): void {
    if (this._phase === "turning") {
      this.patience -= dtMs;
      if (this._check) { this.checkLeft -= dtMs; if (this.checkLeft <= 0) this._check = null; }
      if (this.patience <= 0) this.resolve(false);
    } else if (this._phase === "feedback") {
      this.feedbackLeft -= dtMs;
      if (this.feedbackLeft <= 0) this.advance();
    }
  }

  end(): void { this._phase = "over"; }

  private resolve(correct: boolean): void {
    const ms = Math.round(this.cfg.itemMs - Math.max(0, this.patience));
    const { state } = applyAnswer(this._score, correct, this.patienceFraction, this.scoring);
    this._score = state;
    if (!correct) this._hearts--;
    this._solved = correct;
    this.results.push({ itemId: this._item.id, correct, ms });
    this._phase = "feedback";
    this.feedbackLeft = correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs;
  }

  private advance(): void {
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this.next();
    this.patience = this.cfg.itemMs;
    this._phase = "turning";
  }

  private next(): void {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this._item && this.queue[this.queue.length - 1] === this._item) this.queue.reverse();
    }
    this._item = this.queue.pop() as SpellItem;
    this.chars = [...this._item.target.toLowerCase()];
    this._locked = this.chars.map((c) => !isLetter(c));
    this._idx = this.chars.map((c) => {
      const right = this.alphabet.indexOf(c);
      let k = Math.floor(this.rng() * this.alphabet.length);
      if (k === right) k = (k + 1) % this.alphabet.length; // never start on the answer
      return k;
    });
    this._cursor = Math.max(0, this._locked.indexOf(false));
    this._check = null;
    this._attempts = 0;
    this._solved = false;
    this._serial++;
  }
}
