import { CEFR_LEVELS } from "../../src/content/schemas";
import type { LoadedContent } from "./load";

export interface LanguageStats {
  lexemes: number;
  conceptCoverage: number;
  byCefr: Record<string, number>;
  byFeature: Record<string, Record<string, number>>;
  grammarPoints: number;
  lessons: number;
  dialogues: number;
}

/* Coverage per language / CEFR level / feature value. */
export function computeStats(c: LoadedContent): Record<string, LanguageStats> {
  const concepts = new Map(c.concepts.map((x) => [x.value.id, x.value]));
  const out: Record<string, LanguageStats> = {};
  for (const [code, L] of Object.entries(c.languages)) {
    const byCefr = Object.fromEntries(CEFR_LEVELS.map((l) => [l, 0]));
    const byFeature: LanguageStats["byFeature"] = {};
    const covered = new Set<string>();
    for (const { value: lx } of L.lexicon) {
      covered.add(lx.concept);
      const cefr = concepts.get(lx.concept)?.cefr;
      if (cefr) byCefr[cefr] = (byCefr[cefr] ?? 0) + 1;
      for (const [k, v] of Object.entries(lx.features)) {
        const bucket = (byFeature[k] ??= {});
        bucket[String(v)] = (bucket[String(v)] ?? 0) + 1;
      }
    }
    out[code] = {
      lexemes: L.lexicon.length,
      conceptCoverage: concepts.size ? covered.size / concepts.size : 0,
      byCefr: Object.fromEntries(Object.entries(byCefr).filter(([, n]) => n > 0)),
      byFeature,
      grammarPoints: L.grammar.length,
      lessons: L.curriculum?.units.reduce((n, u) => n + u.lessons.length, 0) ?? 0,
      dialogues: L.dialogues.length,
    };
  }
  return out;
}

export function formatStats(stats: Record<string, LanguageStats>, conceptCount: number): string {
  const lines = [`concepts: ${conceptCount}`];
  for (const [code, s] of Object.entries(stats)) {
    const pct = Math.round(s.conceptCoverage * 100);
    lines.push(`\n${code}: ${s.lexemes} lexemes (${pct}% of concepts), ${s.grammarPoints} grammar points, ${s.lessons} lessons, ${s.dialogues} dialogues`);
    lines.push(`  CEFR: ${Object.entries(s.byCefr).map(([k, n]) => `${k}=${n}`).join(" ") || "-"}`);
    for (const [f, vals] of Object.entries(s.byFeature)) lines.push(`  ${f}: ${Object.entries(vals).map(([k, n]) => `${k}=${n}`).join(" ")}`);
  }
  return lines.join("\n");
}
