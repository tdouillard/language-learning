import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult, PairItem } from "../../types";

export interface MemoryConfig {
  pairsPerBoard: number;
  mismatchHoldMs: number;
  boardPauseMs: number;
}

export type CardState = "down" | "up" | "matched";
/** side 0 shows `a` (target word), side 1 shows `b` (meaning). */
export interface Card { pair: number; side: 0 | 1; text: string; image?: string; state: CardState }
export type MemoryEvent = { type: "match"; cards: [number, number] } | { type: "mismatch"; cards: [number, number] } | { type: "board" };

/** Memory pairs: boards of `pairsPerBoard` pairs; flip two cards, a match is the same pair on opposite sides. */
export class MemoryLogic {
  private _cards: Card[] = [];
  private flipped: number[] = [];
  private hold = 0;
  private pause = 0;
  private clock = 0;
  private _board = 0;
  private _score: ScoreState = initialScore();
  private misses = new Map<string, number>();
  private started = new Map<string, number>();
  private matchedPairs = new Set<string>();
  private _events: MemoryEvent[] = [];
  private boardItems: PairItem[] = [];
  private _over = false;
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly PairItem[],
    private readonly cfg: MemoryConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("MemoryLogic needs at least one pair");
    this.loadBoard(0);
  }

  get cards(): readonly Card[] { return this._cards; }
  get board(): number { return this._board; }
  get boardCount(): number { return Math.ceil(this.items.length / this.cfg.pairsPerBoard); }
  get pairsOnBoard(): number { return this.boardItems.length; }
  get pairsLeft(): number { return this.boardItems.filter((i) => !this.matchedPairs.has(i.id)).length; }
  get score(): ScoreState { return this._score; }
  get isOver(): boolean { return this._over; }
  /** True while a mismatch is shown or the next board is loading: flips are ignored. */
  get locked(): boolean { return this.hold > 0 || this.pause > 0; }

  takeEvents(): MemoryEvent[] { const e = this._events; this._events = []; return e; }

  /** Flip card `index`. Returns false when ignored. */
  flip(index: number): boolean {
    const card = this._cards[index];
    if (this._over || this.locked || !card || card.state !== "down") return false;
    card.state = "up";
    const id = this.idOf(card);
    if (!this.started.has(id)) this.started.set(id, this.clock);
    this.flipped.push(index);
    if (this.flipped.length === 2) this.judge();
    return true;
  }

  update(dtMs: number): void {
    if (this._over) return;
    this.clock += dtMs;
    if (this.hold > 0) {
      this.hold -= dtMs;
      if (this.hold <= 0) {
        this.hold = 0;
        for (const i of this.flipped) if (this._cards[i].state === "up") this._cards[i].state = "down";
        this.flipped = [];
      }
    }
    if (this.pause > 0) {
      this.pause -= dtMs;
      if (this.pause <= 0) {
        this.pause = 0;
        if (this._board + 1 >= this.boardCount) this._over = true;
        else this.loadBoard(this._board + 1);
      }
    }
  }

  /** Results so far plus every pair that was tried but never matched (counted as wrong). */
  finalResults(): ItemResult[] {
    const extra = this.items
      .filter((i) => !this.matchedPairs.has(i.id) && (this.misses.get(i.id) ?? 0) > 0)
      .map((i) => ({ itemId: i.id, correct: false, ms: Math.round(this.clock - (this.started.get(i.id) ?? this.clock)) }));
    return [...this.results, ...extra];
  }

  end(): void { this._over = true; }

  private idOf(card: Card): string { return this.boardItems[card.pair].id; }

  private judge(): void {
    const [a, b] = this.flipped;
    const ca = this._cards[a];
    const cb = this._cards[b];
    if (ca.pair === cb.pair && ca.side !== cb.side) {
      const id = this.idOf(ca);
      ca.state = cb.state = "matched";
      this.flipped = [];
      this.matchedPairs.add(id);
      const clean = (this.misses.get(id) ?? 0) === 0;
      this._score = applyAnswer(this._score, true, clean ? 1 : 0, this.scoring).state;
      this.results.push({ itemId: id, correct: clean, ms: Math.round(this.clock - (this.started.get(id) ?? this.clock)) });
      this._events.push({ type: "match", cards: [a, b] });
      if (this.pairsLeft === 0) {
        this.pause = this.cfg.boardPauseMs;
        this._events.push({ type: "board" });
      }
      return;
    }
    for (const c of [ca, cb]) this.misses.set(this.idOf(c), (this.misses.get(this.idOf(c)) ?? 0) + 1);
    this._score = applyAnswer(this._score, false, 0, this.scoring).state;
    this.hold = this.cfg.mismatchHoldMs;
    this._events.push({ type: "mismatch", cards: [a, b] });
  }

  private loadBoard(n: number): void {
    this._board = n;
    this.flipped = [];
    this.boardItems = this.items.slice(n * this.cfg.pairsPerBoard, (n + 1) * this.cfg.pairsPerBoard);
    const cards: Card[] = this.boardItems.flatMap((it, pair) => [
      { pair, side: 0 as const, text: it.a, image: it.image, state: "down" as const },
      { pair, side: 1 as const, text: it.b, image: it.image, state: "down" as const },
    ]);
    this._cards = shuffle(cards, this.rng);
  }
}
