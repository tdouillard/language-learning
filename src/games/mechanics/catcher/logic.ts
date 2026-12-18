import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult, SpellItem } from "../../types";

export interface CatcherConfig {
  hearts: number;
  /** Time (ms) a letter takes to fall from the top to the catch line. */
  fallMs: number;
  spawnEveryMs: number;
  /** Chance that a spawned letter is the one needed next (it is forced when none is falling). */
  needChance: number;
  /** Time budget per word. */
  wordMs: number;
  correctFeedbackMs: number;
  wrongRevealMs: number;
  /** A new letter only spawns in a lane whose latest letter is at least this far (0..1) down. */
  laneGap: number;
}

export interface Letter { id: number; char: string; lane: number; /** 0 = top, 1 = catch line */ y: number }
export type CatcherEvent =
  | { type: "catch"; ok: boolean; lane: number; char: string }
  | { type: "miss"; lane: number; char: string }
  | { type: "word"; correct: boolean };
export interface CatcherFeedback { correct: boolean; msLeft: number; points: number }
export type CatcherPhase = "playing" | "feedback" | "over";

const isSkippable = (ch: string): boolean => /[\s\-'’.]/.test(ch);
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Letters fall down lanes; the hero stands in a lane and must catch the letters of the word in order. */
export class CatcherLogic {
  private queue: SpellItem[] = [];
  private _item: SpellItem;
  private _letters: Letter[] = [];
  private _progress = 0;
  private _lane: number;
  private _phase: CatcherPhase = "playing";
  private _feedback: CatcherFeedback | null = null;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _serial = 0;
  private _mistakes = 0;
  private nextId = 0;
  private spawnClock = 0;
  private left: number;
  private decoys: string[];
  private _events: CatcherEvent[] = [];
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly SpellItem[],
    readonly lanes: number,
    private readonly cfg: CatcherConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("CatcherLogic needs at least one item");
    this._hearts = cfg.hearts;
    this.left = cfg.wordMs;
    this._lane = Math.floor(lanes / 2);
    const pool = new Set<string>();
    for (const it of items) for (const ch of it.target.toLowerCase()) if (!isSkippable(ch)) pool.add(ch);
    this.decoys = [...pool];
    this._item = this.next();
  }

  get item(): SpellItem { return this._item; }
  get letters(): readonly Letter[] { return this._letters; }
  get lane(): number { return this._lane; }
  get phase(): CatcherPhase { return this._phase; }
  get feedback(): CatcherFeedback | null { return this._feedback; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get serial(): number { return this._serial; }
  get mistakes(): number { return this._mistakes; }
  get isOver(): boolean { return this._phase === "over"; }
  get timeFraction(): number { return this.left / this.cfg.wordMs; }
  /** Characters of the target already caught (including auto-skipped separators). */
  get progress(): number { return this._progress; }
  get needed(): string | null { return this._progress < this._item.target.length ? this._item.target[this._progress] : null; }

  takeEvents(): CatcherEvent[] { const e = this._events; this._events = []; return e; }

  moveTo(lane: number): void { this._lane = Math.max(0, Math.min(this.lanes - 1, Math.trunc(lane))); }
  step(dx: number): void { this.moveTo(this._lane + dx); }

  update(dtMs: number): void {
    if (this._phase === "feedback" && this._feedback) {
      this._feedback.msLeft -= dtMs;
      if (this._feedback.msLeft <= 0) this.advance();
      return;
    }
    if (this._phase !== "playing") return;
    this.left -= dtMs;
    this.spawnClock += dtMs;
    while (this.spawnClock >= this.cfg.spawnEveryMs) {
      this.spawnClock -= this.cfg.spawnEveryMs;
      this.spawn();
    }
    for (const l of this._letters) l.y += dtMs / this.cfg.fallMs;
    const landed = this._letters.filter((l) => l.y >= 1);
    this._letters = this._letters.filter((l) => l.y < 1);
    for (const l of landed) {
      if (this._phase !== "playing") break;
      this.land(l);
    }
    if (this._phase === "playing" && this.left <= 0) this.finish(false);
  }

  end(): void { this._phase = "over"; }

  private land(l: Letter): void {
    if (l.lane !== this._lane) {
      this._events.push({ type: "miss", lane: l.lane, char: l.char });
      return;
    }
    const need = this.needed;
    if (need !== null && same(l.char, need)) {
      this._progress++;
      this.skipSeparators();
      this._events.push({ type: "catch", ok: true, lane: l.lane, char: l.char });
      if (this._progress >= this._item.target.length) this.finish(this._mistakes === 0);
      return;
    }
    this._mistakes++;
    this._hearts--;
    this._events.push({ type: "catch", ok: false, lane: l.lane, char: l.char });
    if (this._hearts <= 0) this.finish(false);
  }

  private finish(correct: boolean): void {
    const ms = Math.round(this.cfg.wordMs - Math.max(0, this.left));
    const { state, points } = applyAnswer(this._score, correct, this.timeFraction, this.scoring);
    this._score = state;
    this.results.push({ itemId: this._item.id, correct, ms });
    this._letters = [];
    this._feedback = { correct, points, msLeft: correct ? this.cfg.correctFeedbackMs : this.cfg.wrongRevealMs };
    this._phase = "feedback";
    this._events.push({ type: "word", correct });
  }

  private advance(): void {
    this._feedback = null;
    if (this._hearts <= 0) {
      this._phase = "over";
      return;
    }
    this._item = this.next();
    this.left = this.cfg.wordMs;
    this.spawnClock = 0;
    this._phase = "playing";
  }

  private skipSeparators(): void {
    const t = this._item.target;
    while (this._progress < t.length && isSkippable(t[this._progress])) this._progress++;
  }

  private spawn(): void {
    const free = Array.from({ length: this.lanes }, (_, i) => i)
      .filter((lane) => !this._letters.some((l) => l.lane === lane && l.y < this.cfg.laneGap));
    if (free.length === 0 || this._letters.length >= this.lanes) return;
    const need = this.needed;
    const needFalling = need !== null && this._letters.some((l) => same(l.char, need));
    const useNeed = need !== null && (!needFalling || this.rng() < this.cfg.needChance);
    const char = useNeed && need !== null ? need : this.decoys[Math.floor(this.rng() * this.decoys.length)];
    const lane = free[Math.floor(this.rng() * free.length)];
    this._letters.push({ id: this.nextId++, char, lane, y: 0 });
  }

  private next(): SpellItem {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this._item && this.queue[this.queue.length - 1] === this._item) this.queue.reverse();
    }
    const item = this.queue.pop() as SpellItem;
    this._serial++;
    this._progress = 0;
    this._mistakes = 0;
    this._letters = [];
    this._item = item;
    this.skipSeparators();
    return item;
  }
}
