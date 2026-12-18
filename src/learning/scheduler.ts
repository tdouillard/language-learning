import { learningConfig } from "./config";
import { isDue } from "./fsrs";
import { shuffled } from "./rng";
import type { CardState, LearningConfig, Rng } from "./types";

export interface PlannedItem {
  itemId: string;
  kind: "review" | "new";
}

export interface SessionInput {
  /** Existing FSRS states keyed by item id. */
  states: Record<string, CardState>;
  /** Items of the current lesson, in curriculum order. */
  lessonItemIds: string[];
  now: Date;
  rng: Rng;
  config?: LearningConfig;
  /** Override the configured session size. */
  size?: number;
}

/** Due reviews (most overdue first) plus new lesson items, shuffled together. */
export function buildSessionPlan(input: SessionInput): PlannedItem[] {
  const cfg = (input.config ?? learningConfig).session;
  const size = input.size ?? cfg.size;
  const due = Object.entries(input.states)
    .filter(([, s]) => isDue(s, input.now))
    .sort((a, b) => a[1].due.localeCompare(b[1].due) || a[0].localeCompare(b[0]))
    .map(([id]) => id);
  const fresh = input.lessonItemIds.filter((id) => !(id in input.states));

  const wantNew = Math.min(Math.round(size * cfg.newRatio), cfg.maxNew);
  const reviewCount = Math.min(size - Math.min(wantNew, fresh.length), due.length);
  // Backfill unused review slots with extra new items, within maxNew.
  const newCount = Math.min(fresh.length, cfg.maxNew, size - reviewCount);

  const plan: PlannedItem[] = [
    ...due.slice(0, reviewCount).map((itemId) => ({ itemId, kind: "review" as const })),
    ...fresh.slice(0, newCount).map((itemId) => ({ itemId, kind: "new" as const })),
  ];
  return shuffled(plan, input.rng);
}
