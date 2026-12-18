import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";
import { applyAnswer, initialScore } from "../../engine/scoring";
import type { ScoreState, ScoringConfig } from "../../engine/scoring";
import type { CategorizeItem, ItemResult } from "../../types";

export interface SliceConfig {
  hearts: number;
  /** Ingredients on the board per round. */
  slots: number;
  /** At most this many ingredients match the rule in one round. */
  matchMax: number;
  roundMs: number;
  /** Pause after a round is settled, before the next board. */
  settleMs: number;
}

export type SliceMark = "idle" | "ok" | "bad" | "missed" | "kept";
export interface Ingredient { item: CategorizeItem; matches: boolean; mark: SliceMark }
export type SlicePhase = "slicing" | "settle" | "over";

/** The rule is the bin label an ingredient belongs to; `matches` compares labels so bins need no shared index. */
export const binLabel = (i: CategorizeItem): string => i.bins[i.bin] ?? "";

/** True when the pointer segment (x0,y0)->(x1,y1) passes through the rectangle (sampled, so fast swipes still hit). */
export function segmentHitsRect(
  x0: number, y0: number, x1: number, y1: number, r: { x: number; y: number; w: number; h: number }, step = 2,
): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    const y = y0 + ((y1 - y0) * k) / n;
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
  }
  return false;
}

/** Content-agnostic, render-free: slice only the ingredients that match the rule on the recipe card. */
export class SliceLogic {
  private queue: CategorizeItem[] = [];
  private _board: Ingredient[] = [];
  private _rule = "";
  private _phase: SlicePhase = "slicing";
  private _left: number;
  private settle = 0;
  private _hearts: number;
  private _round = 0;
  private _score: ScoreState = initialScore();
  readonly results: ItemResult[] = [];

  constructor(
    private readonly items: readonly CategorizeItem[],
    private readonly cfg: SliceConfig,
    private readonly scoring: ScoringConfig,
    private readonly rng: Rng,
  ) {
    if (items.length === 0) throw new Error("SliceLogic needs at least one item");
    this._hearts = cfg.hearts;
    this._left = cfg.roundMs;
    this.deal();
  }

  get board(): readonly Ingredient[] { return this._board; }
  get rule(): string { return this._rule; }
  get phase(): SlicePhase { return this._phase; }
  get hearts(): number { return this._hearts; }
  get score(): ScoreState { return this._score; }
  get round(): number { return this._round; }
  get isOver(): boolean { return this._phase === "over"; }
  get timeFraction(): number { return Math.max(0, this._left / this.cfg.roundMs); }
  get remainingMatches(): number { return this._board.filter((g) => g.matches && g.mark === "idle").length; }

  /** Slice ingredient `index`. Returns correctness (null when ignored). */
  slice(index: number): boolean | null {
    const g = this._board[index];
    if (this._phase !== "slicing" || !g || g.mark !== "idle") return null;
    const ok = g.matches;
    g.mark = ok ? "ok" : "bad";
    this.record(g.item, ok);
    if (!ok) this.loseHeart();
    if (this.remainingMatches === 0) this.closeRound();
    return ok;
  }

  update(dtMs: number): void {
    if (this._phase === "slicing") {
      this._left -= dtMs;
      if (this._left <= 0) this.closeRound();
    } else if (this._phase === "settle") {
      this.settle -= dtMs;
      if (this.settle <= 0) this.advance();
    }
  }

  private closeRound(): void {
    for (const g of this._board) {
      if (g.mark !== "idle") continue;
      if (g.matches) { g.mark = "missed"; this.record(g.item, false); this.loseHeart(); }
      else { g.mark = "kept"; this.results.push({ itemId: g.item.id, correct: true, ms: this.elapsed() }); }
    }
    this._phase = "settle";
    this.settle = this.cfg.settleMs;
  }

  private advance(): void {
    if (this._hearts <= 0) { this._phase = "over"; return; }
    this.deal();
    this._phase = "slicing";
  }

  private elapsed(): number { return Math.round(this.cfg.roundMs - Math.max(0, this._left)); }

  private record(item: CategorizeItem, correct: boolean): void {
    this._score = applyAnswer(this._score, correct, this.timeFraction, this.scoring).state;
    this.results.push({ itemId: item.id, correct, ms: this.elapsed() });
  }

  private loseHeart(): void { this._hearts = Math.max(0, this._hearts - 1); }

  private take(pred: (i: CategorizeItem) => boolean, ruleSeed?: CategorizeItem): CategorizeItem | undefined {
    const at = this.queue.findIndex((i) => pred(i) && i !== ruleSeed);
    return at < 0 ? undefined : this.queue.splice(at, 1)[0];
  }

  /** Round = one anchor ingredient (sets the rule) + more of the same bin + decoys from other bins. */
  private deal(): void {
    if (this.queue.length < this.cfg.slots) this.queue = [...this.queue, ...shuffle(this.items, this.rng)];
    const anchor = this.queue.shift() as CategorizeItem;
    this._rule = binLabel(anchor);
    const same = (i: CategorizeItem) => binLabel(i) === this._rule;
    const picks: CategorizeItem[] = [anchor];
    const wantMatches = 1 + Math.floor(this.rng() * this.cfg.matchMax);
    while (picks.length < wantMatches) { const m = this.take(same); if (!m) break; picks.push(m); }
    while (picks.length < this.cfg.slots) { const d = this.take((i) => !same(i)) ?? this.take(() => true); if (!d) break; picks.push(d); }
    const seen = new Set<string>();
    this._board = shuffle(picks, this.rng).filter((p) => !seen.has(p.id) && !!seen.add(p.id))
      .map((item) => ({ item, matches: same(item), mark: "idle" as SliceMark }));
    this._left = this.cfg.roundMs;
    this._round++;
  }
}
