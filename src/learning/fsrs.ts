import { createEmptyCard, fsrs, generatorParameters, Rating, State } from "ts-fsrs";
import type { Card, Grade } from "ts-fsrs";
import { learningConfig } from "./config";
import type { CardState, ItemResult, LearningConfig, RatingName } from "./types";

const RATINGS: Record<RatingName, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

function toCard(s: CardState): Card {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    elapsed_days: s.elapsed_days,
    scheduled_days: s.scheduled_days,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as State,
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  } as Card;
}

function fromCard(c: Card): CardState {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as number,
    last_review: c.last_review ? c.last_review.toISOString() : null,
  };
}

export function newCardState(now: Date = new Date()): CardState {
  return fromCard(createEmptyCard(now));
}

/** wrong=Again, correct but slow=Hard, correct=Good, correct and fast=Easy. */
export function ratingFromResult(
  result: Pick<ItemResult, "correct" | "ms">,
  cfg: LearningConfig = learningConfig,
): RatingName {
  if (!result.correct) return "again";
  if (result.ms >= cfg.rating.slowMs) return "hard";
  if (result.ms <= cfg.rating.fastMs) return "easy";
  return "good";
}

/** Apply one review. `prev` null means the item has never been seen. */
export function reviewCard(
  prev: CardState | null,
  rating: RatingName,
  now: Date = new Date(),
  cfg: LearningConfig = learningConfig,
): CardState {
  const scheduler = fsrs(
    generatorParameters({
      request_retention: cfg.fsrs.requestRetention,
      maximum_interval: cfg.fsrs.maximumIntervalDays,
      enable_fuzz: cfg.fsrs.enableFuzz,
    }),
  );
  const card = prev ? toCard(prev) : createEmptyCard(now);
  return fromCard(scheduler.next(card, now, RATINGS[rating]).card);
}

export function reviewResult(
  prev: CardState | null,
  result: Pick<ItemResult, "correct" | "ms">,
  now: Date = new Date(),
  cfg: LearningConfig = learningConfig,
): CardState {
  return reviewCard(prev, ratingFromResult(result, cfg), now, cfg);
}

export function isDue(state: CardState, now: Date): boolean {
  return new Date(state.due).getTime() <= now.getTime();
}
