export interface ScoringConfig {
  basePoints: number;
  speedBonusMax: number;
  comboStep: number;
  comboMax: number;
  wrongPenalty: number;
}

export interface ScoreState {
  score: number;
  combo: number;
  bestCombo: number;
  correct: number;
  wrong: number;
}

export const initialScore = (): ScoreState => ({ score: 0, combo: 0, bestCombo: 0, correct: 0, wrong: 0 });

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Multiplier for the next correct answer given the current streak. */
export function comboMultiplier(combo: number, cfg: ScoringConfig): number {
  return Math.min(cfg.comboMax, 1 + cfg.comboStep * combo);
}

/**
 * Apply one answer. `timeFraction` is the share of the time budget still left (1 = instant),
 * rewarding fast answers. Returns a new state and the points earned (negative on a penalty).
 */
export function applyAnswer(
  state: ScoreState, correct: boolean, timeFraction: number, cfg: ScoringConfig,
): { state: ScoreState; points: number } {
  if (!correct) {
    const next = Math.max(0, state.score - cfg.wrongPenalty);
    return {
      state: { ...state, score: next, combo: 0, wrong: state.wrong + 1 },
      points: next - state.score,
    };
  }
  const raw = cfg.basePoints + cfg.speedBonusMax * clamp01(timeFraction);
  const points = Math.round(raw * comboMultiplier(state.combo, cfg));
  const combo = state.combo + 1;
  return {
    state: {
      score: state.score + points, combo, bestCombo: Math.max(state.bestCombo, combo),
      correct: state.correct + 1, wrong: state.wrong,
    },
    points,
  };
}

export function accuracy(state: ScoreState): number {
  const total = state.correct + state.wrong;
  return total === 0 ? 0 : state.correct / total;
}
