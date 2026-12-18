/* Per-skill weakness (0 strong .. 1 weak) for the recommender, from the latest fluency test and recent game accuracy. */
import type { GameResultRow, TestResultRow } from "../services/schemas";

export const TEST_SCORE_MAX = 100;
/** Share of the weakness that comes from the test when both a test and recent games speak about a skill. */
export const TEST_WEIGHT = 0.6;

type SkillsOf = (gameId: string) => readonly string[] | undefined;

export function computeWeakness(
  tests: readonly TestResultRow[], games: readonly GameResultRow[], skillsOf: SkillsOf,
): Record<string, number> {
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const fromTest: Record<string, number> = {};
  const latest = [...tests].sort((a, b) => b.taken_at.localeCompare(a.taken_at))[0];
  for (const [skill, score] of Object.entries(latest?.scores ?? {})) fromTest[skill] = clamp(1 - score / TEST_SCORE_MAX);

  const acc: Record<string, { sum: number; n: number }> = {};
  for (const g of games) {
    for (const skill of skillsOf(g.game_id) ?? []) {
      const a = (acc[skill] ??= { sum: 0, n: 0 });
      a.sum += g.accuracy;
      a.n += 1;
    }
  }
  const out: Record<string, number> = {};
  for (const skill of new Set([...Object.keys(fromTest), ...Object.keys(acc)])) {
    const t = fromTest[skill];
    const g = acc[skill] ? clamp(1 - acc[skill].sum / acc[skill].n) : undefined;
    out[skill] = t !== undefined && g !== undefined ? TEST_WEIGHT * t + (1 - TEST_WEIGHT) * g : (t ?? g ?? 0);
  }
  return out;
}
