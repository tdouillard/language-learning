import type { Rng } from "../../engine/rng";
import type { ScoringConfig } from "../../engine/scoring";
import type { ClozeItem } from "../../types";
import { ChoiceRound } from "./round";
import type { RoundConfig } from "./round";

export type ClozePanelConfig = RoundConfig;

export const BLANK = "____";

/** The panel's sentence with the gap shown as a blank, or filled with `word`. */
export const clozeText = (item: ClozeItem, word: string | null = null): string => `${item.before}${word ?? BLANK}${item.after}`;

/** Cloze panel: read the sentence in the speech bubble, pick the word that fills the gap. */
export class ClozePanelLogic extends ChoiceRound<ClozeItem> {
  constructor(items: readonly ClozeItem[], cfg: ClozePanelConfig, scoring: ScoringConfig, rng: Rng) {
    super(items, (i) => i.answer, (i) => i.options.length, cfg, scoring, rng);
  }

  /** Bubble text for the current prompt: filled with the right word once the answer is revealed. */
  get bubbleText(): string {
    return clozeText(this.item, this.feedback ? this.item.options[this.item.answer] : null);
  }
}
