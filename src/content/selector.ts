import type { Concept, Selector } from "./types";

/** Does a concept fall under a lesson's selector (tags must all match; cefr/pos when given)? */
export function matchesSelector(c: Concept, s: Selector): boolean {
  return (!s.tags || s.tags.every((t) => c.tags.includes(t))) && (!s.cefr || c.cefr === s.cefr) && (!s.pos || c.pos === s.pos);
}
