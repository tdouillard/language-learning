import type { Rng } from "../../engine/rng";
import type { ScoringConfig } from "../../engine/scoring";
import type { CategorizeItem } from "../../types";
import { ChoiceRound } from "../cloze-panel/round";
import type { RoundConfig } from "../cloze-panel/round";

export type SortBinsConfig = RoundConfig;

/** Sort-into-bins: an object arrives, the player drops it in the bin of its category. */
export class SortBinsLogic extends ChoiceRound<CategorizeItem> {
  constructor(items: readonly CategorizeItem[], cfg: SortBinsConfig, scoring: ScoringConfig, rng: Rng) {
    super(items, (i) => i.bin, (i) => i.bins.length, cfg, scoring, rng);
  }
}
