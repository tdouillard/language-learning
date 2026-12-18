import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import type { ItemResult, PairItem } from "../../types";

export interface ConnectConfig {
  /** Wrong links allowed before the board is lost. */
  hearts: number;
  pairsPerRound: number;
  wrongFeedbackMs: number;
  roundClearMs: number;
  /** A link made within this many ms of the previous event earns the full speed bonus. */
  quickLinkMs: number;
}

export interface Card { itemId: string; text: string; image?: string; side: 0 | 1 }
export interface Link { l: number; r: number }
export type PickOutcome = "selected" | "deselected" | "linked" | "wrong";
export type ConnectPhase = "play" | "clear" | "over";

/** Content-agnostic matching: tap a card on one side, then its match on the other, to stretch a string between them. */
export class ConnectLogic {
  private queue: PairItem[] = [];
  private _left: Card[] = [];
  private _right: Card[] = [];
  private _links: Link[] = [];
  private _selected: { side: 0 | 1; index: number } | null = null;
  private _wrong: { l: number; r: number; msLeft: number } | null = null;
  private missed = new Set<string>();
  private _phase: ConnectPhase = "play";
  private clearLeft = 0;
  private sinceEvent = 0;
  private _hearts: number;
  private _score: ScoreState = initialScore();
  private _round = 0;
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly PairItem[],
    private readonly cfg: ConnectConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("ConnectLogic needs at least one item");
    this._hearts = cfg.hearts;
    this.startRound();
  }

  get left(): readonly Card[] { return this._left; }
  get right(): readonly Card[] { return this._right; }
  get links(): readonly Link[] { return this._links; }
  get selected(): { side: 0 | 1; index: number } | null { return this._selected; }
  get wrongLink(): { l: number; r: number; msLeft: number } | null { return this._wrong; }
  get phase(): ConnectPhase { return this._phase; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  /** Increments with every new round of cards. */
  get round(): number { return this._round; }
  get isOver(): boolean { return this._phase === "over"; }
  get roundSize(): number { return this._left.length; }

  isLinked(side: 0 | 1, index: number): boolean {
    return this._links.some((k) => (side === 0 ? k.l : k.r) === index);
  }

  pick(side: 0 | 1, index: number): PickOutcome | null {
    const cards = side === 0 ? this._left : this._right;
    if (this._phase !== "play" || this._hearts <= 0 || index < 0 || index >= cards.length || this.isLinked(side, index)) return null;
    const sel = this._selected;
    if (!sel || sel.side === side) {
      if (sel && sel.index === index) { this._selected = null; return "deselected"; }
      this._selected = { side, index };
      return "selected";
    }
    this._selected = null;
    const l = side === 1 ? sel.index : index;
    const r = side === 1 ? index : sel.index;
    return this._left[l].itemId === this._right[r].itemId ? this.link(l, r) : this.mislink(l, r);
  }

  update(dtMs: number): void {
    if (this._phase === "play") {
      this.sinceEvent += dtMs;
      if (this._wrong) {
        this._wrong.msLeft -= dtMs;
        if (this._wrong.msLeft <= 0) { this._wrong = null; if (this._hearts <= 0) this._phase = "over"; }
      }
    } else if (this._phase === "clear") {
      this.clearLeft -= dtMs;
      if (this.clearLeft <= 0) { this.startRound(); this._phase = "play"; }
    }
  }

  end(): void { this._phase = "over"; }

  private link(l: number, r: number): PickOutcome {
    const id = this._left[l].itemId;
    const firstTry = !this.missed.has(id);
    this._links.push({ l, r });
    this.results.push({ itemId: id, correct: firstTry, ms: Math.round(this.sinceEvent) });
    if (firstTry) {
      const frac = Math.min(1, this.cfg.quickLinkMs / Math.max(1, this.sinceEvent));
      this._score = applyAnswer(this._score, true, frac, this.scoring).state;
    }
    this.sinceEvent = 0;
    if (this._links.length === this._left.length) { this._phase = "clear"; this.clearLeft = this.cfg.roundClearMs; }
    return "linked";
  }

  private mislink(l: number, r: number): PickOutcome {
    this.missed.add(this._left[l].itemId);
    this.missed.add(this._right[r].itemId);
    this._score = applyAnswer(this._score, false, 0, this.scoring).state;
    this._hearts--;
    this._wrong = { l, r, msLeft: this.cfg.wrongFeedbackMs };
    return "wrong";
  }

  /** Round cards come from the reshuffled queue; an item never appears twice in the same round. */
  private startRound(): void {
    const n = Math.min(this.cfg.pairsPerRound, this.items.length);
    const picked: PairItem[] = [];
    while (picked.length < n) {
      if (this.queue.length === 0) this.queue = shuffle(this.items, this.rng);
      const it = this.queue.pop() as PairItem;
      if (!picked.includes(it)) picked.push(it);
    }
    this._left = picked.map((p) => ({ itemId: p.id, text: p.a, image: p.image, side: 0 }));
    this._right = shuffle(picked, this.rng).map((p) => ({ itemId: p.id, text: p.b, side: 1 as const }));
    this._links = [];
    this._selected = null;
    this._wrong = null;
    this.missed.clear();
    this.sinceEvent = 0;
    this._round++;
  }
}
