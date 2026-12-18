import { learningConfig } from "./config";
import type { FluencyConfig } from "./types";

const PERCENT = 100;

export interface Answer {
  level: number;
  correct: boolean;
  /** Optional grammar/vocab feature tag, e.g. "de.case.dative". */
  feature?: string;
}

export interface SkillState {
  level: number;
  answers: Answer[];
}

export interface FluencyState {
  skills: Record<string, SkillState>;
  /** Skill order, used for round-robin and tie-breaks. */
  order: string[];
}

export interface FocusEntry {
  kind: "skill" | "feature";
  key: string;
  score: number;
}

export interface FluencyResult {
  /** 0-100 per skill; null when the skill was never answered. */
  scores: Record<string, number | null>;
  overall: number;
  cefr: string;
  focus: FocusEntry[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function startTest(skills: readonly string[], cfg: FluencyConfig = learningConfig.fluency): FluencyState {
  const state: FluencyState = { skills: {}, order: [...skills] };
  for (const s of skills) state.skills[s] = { level: cfg.startLevel, answers: [] };
  return state;
}

/** Skill with the fewest answers that is still under its quota; null when the test is complete. */
export function nextSkill(state: FluencyState, cfg: FluencyConfig = learningConfig.fluency): string | null {
  let best: string | null = null;
  for (const s of state.order) {
    const n = state.skills[s].answers.length;
    if (n >= cfg.itemsPerSkill) continue;
    if (best === null || n < state.skills[best].answers.length) best = s;
  }
  return best;
}

export function isComplete(state: FluencyState, cfg: FluencyConfig = learningConfig.fluency): boolean {
  return nextSkill(state, cfg) === null;
}

/** Staircase step: up on correct, down on wrong, clamped to [0, maxLevel]. Pure. */
export function recordAnswer(
  state: FluencyState,
  skill: string,
  correct: boolean,
  feature?: string,
  cfg: FluencyConfig = learningConfig.fluency,
): FluencyState {
  const cur = state.skills[skill];
  if (!cur) throw new Error(`Unknown skill: ${skill}`);
  const level = clamp(cur.level + (correct ? cfg.upStep : -cfg.downStep), 0, cfg.maxLevel);
  const answer: Answer = feature === undefined ? { level: cur.level, correct } : { level: cur.level, correct, feature };
  return { ...state, skills: { ...state.skills, [skill]: { level, answers: [...cur.answers, answer] } } };
}

/** Mean of recent asked levels plus the level the staircase moved to, as % of maxLevel. */
export function skillScore(s: SkillState, cfg: FluencyConfig = learningConfig.fluency): number | null {
  if (s.answers.length === 0) return null;
  const levels = s.answers.slice(-cfg.estimateWindow).map((a) => a.level);
  levels.push(s.level);
  const mean = levels.reduce((a, b) => a + b, 0) / levels.length;
  return Math.round((mean / cfg.maxLevel) * PERCENT);
}

export function cefrFor(score: number, cfg: FluencyConfig = learningConfig.fluency): string {
  const sorted = [...cfg.cefrThresholds].sort((a, b) => a.min - b.min);
  let out = sorted[0].cefr;
  for (const t of sorted) if (score >= t.min) out = t.cefr;
  return out;
}

function featureScores(state: FluencyState, cfg: FluencyConfig): FocusEntry[] {
  const tally = new Map<string, { ok: number; n: number }>();
  for (const s of Object.values(state.skills)) {
    for (const a of s.answers) {
      if (!a.feature) continue;
      const t = tally.get(a.feature) ?? { ok: 0, n: 0 };
      t.n += 1;
      if (a.correct) t.ok += 1;
      tally.set(a.feature, t);
    }
  }
  return [...tally.entries()]
    .filter(([, t]) => t.n >= cfg.minFeatureAnswers)
    .map(([key, t]) => ({ kind: "feature" as const, key, score: Math.round((t.ok / t.n) * PERCENT) }));
}

export function computeResult(state: FluencyState, cfg: FluencyConfig = learningConfig.fluency): FluencyResult {
  const scores: Record<string, number | null> = {};
  const skillEntries: FocusEntry[] = [];
  for (const skill of state.order) {
    const score = skillScore(state.skills[skill], cfg);
    scores[skill] = score;
    if (score !== null) skillEntries.push({ kind: "skill", key: skill, score });
  }
  const answered = skillEntries.map((e) => e.score);
  const overall = answered.length ? Math.round(answered.reduce((a, b) => a + b, 0) / answered.length) : 0;
  const focus = [...skillEntries, ...featureScores(state, cfg)]
    .sort((a, b) => a.score - b.score || a.kind.localeCompare(b.kind) || a.key.localeCompare(b.key))
    .slice(0, cfg.focusCount);
  return { scores, overall, cefr: cefrFor(overall, cfg), focus };
}
