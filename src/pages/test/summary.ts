import { SKILL_IDS } from "../../games/types";
import type { FocusEntry } from "../../learning/fluency";
import type { TestResultRow } from "../../services/schemas";
import cfg from "./test.config.json";

/** The Play skill that trains a focus entry: a feature like "de.gender" maps to the skill of that name when one exists. */
export function playSkillFor(entry: FocusEntry): string {
  if (entry.kind === "skill") return (cfg.playSkill as Record<string, string>)[entry.key] ?? cfg.fallbackPlaySkill;
  const name = entry.key.split(".").pop() ?? "";
  return (SKILL_IDS as readonly string[]).includes(name) ? name : cfg.fallbackPlaySkill;
}

/** Route that opens Play on a session focused on the weak spots (distinct skills, weakest first). */
export function focusRoute(focus: readonly FocusEntry[]): string {
  const skills = [...new Set(focus.map(playSkillFor))];
  return skills.length ? `/?focus=${skills.join(",")}` : "/";
}

export const featureName = (key: string): string => key.split(".").slice(1).join(".") || key;

export interface HistoryRow {
  id: string;
  takenAt: string;
  cefr: string;
  overall: number;
  /** Change of the overall score since the previous test; null for the first one. */
  delta: number | null;
}

export function overallOf(scores: Record<string, number>): number {
  const v = Object.values(scores);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
}

/** Newest first, each row compared with the test before it. */
export function historyRows(results: readonly TestResultRow[]): HistoryRow[] {
  const asc = [...results].sort((a, b) => a.taken_at.localeCompare(b.taken_at));
  const rows = asc.map((r, i): HistoryRow => {
    const overall = overallOf(r.scores);
    return { id: r.id, takenAt: r.taken_at, cefr: r.cefr, overall, delta: i === 0 ? null : overall - overallOf(asc[i - 1].scores) };
  });
  return rows.reverse().slice(0, cfg.historyLimit);
}
