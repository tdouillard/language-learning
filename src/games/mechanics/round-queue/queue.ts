import { shuffle } from "../../engine/rng";
import type { Rng } from "../../engine/rng";

/** Items cycle in reshuffled rounds; the same item is never served twice in a row when avoidable. */
export class RoundQueue<T> {
  private queue: T[] = [];
  private last: T | undefined;

  constructor(private readonly items: readonly T[], private readonly rng: Rng) {
    if (items.length === 0) throw new Error("RoundQueue needs at least one item");
  }

  next(): T {
    if (this.queue.length === 0) {
      this.queue = shuffle(this.items, this.rng);
      if (this.items.length > 1 && this.queue[this.queue.length - 1] === this.last) this.queue.reverse();
    }
    this.last = this.queue.pop() as T;
    return this.last;
  }
}
