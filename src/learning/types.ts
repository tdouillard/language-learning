/** Minimal, content-agnostic types for the learning core. Ids are plain strings. */

export type Rng = () => number;

export type RatingName = "again" | "hard" | "good" | "easy";

/** Serializable FSRS card state; maps 1:1 to the `item_states` columns. */
export interface CardState {
  due: string; // ISO date
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: number; // ts-fsrs State: 0 New, 1 Learning, 2 Review, 3 Relearning
  last_review: string | null; // ISO date
}

export interface ItemResult {
  itemId: string;
  correct: boolean;
  ms: number;
}

export interface LearningConfig {
  fsrs: { requestRetention: number; maximumIntervalDays: number; enableFuzz: boolean };
  rating: { fastMs: number; slowMs: number };
  session: { size: number; newRatio: number; maxNew: number };
  mastery: { stabilityDays: number; unlockThreshold: number };
  /** Minimum active-lesson mastery (0..1) to unlock a game tier. "recognise" is always open. */
  tiers: { recall: number; judge: number };
  /** Learn step: the FSRS rating given to a word shown for the first time (no check answered it). */
  learn: { introRating: RatingName };
  /** Placement: CEFR order (low to high) and the FSRS fields given to lessons marked as already known. */
  placement: { cefrOrder: string[]; difficulty: number; reps: number };
  recommender: {
    baseWeight: number;
    weaknessWeight: number;
    preferenceBoost: number;
    recentPenalty: number;
    recentWindow: number;
    defaultWeakness: number;
  };
  fluency: FluencyConfig;
}

export interface FluencyConfig {
  maxLevel: number;
  startLevel: number;
  upStep: number;
  downStep: number;
  itemsPerSkill: number;
  estimateWindow: number;
  minFeatureAnswers: number;
  focusCount: number;
  cefrThresholds: { cefr: string; min: number }[];
}

export interface GameMeta {
  id: string;
  theme: string;
  mechanic: string;
  skills: string[];
  durationSec: number | [number, number];
}
