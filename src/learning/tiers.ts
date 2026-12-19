import { learningConfig } from "./config";
import type { LearningConfig } from "./types";

/** The tier every learner can play from the first session; the other tiers are gated by `learningConfig.tiers`. */
export const OPEN_TIER = "recognise";

/** Tiers open at an active-lesson mastery (0..1): OPEN_TIER plus every gated tier whose threshold is reached. */
export function allowedTiers(mastery: number, cfg: LearningConfig = learningConfig): string[] {
  const gated = Object.entries(cfg.tiers)
    .filter(([, min]) => mastery >= min)
    .map(([tier]) => tier);
  return [OPEN_TIER, ...gated];
}
