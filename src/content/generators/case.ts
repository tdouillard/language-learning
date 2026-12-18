import type { ChoiceItem } from "../../games/types";
import { articleFeature, entriesFor, itemId } from "./context";
import type { GenContext } from "./context";

/**
 * Case drills: "___ Apfel (acc)" with the declared definite article of each case as options.
 * Only a case whose article is unique among the declared cases for that gender is asked, so the answer is never ambiguous.
 * Purely data-driven: the case feature and the article table come from the language's language.yaml.
 */
export function caseChoice(ctx: GenContext, ids: readonly string[], limit: number, caseFeature: string): ChoiceItem[] {
  const lang = ctx.target.language;
  const genderFeature = articleFeature(lang);
  const cases = lang.features[caseFeature]?.values.map(String) ?? [];
  if (!genderFeature || cases.length < 2) return [];
  const out: ChoiceItem[] = [];
  for (const e of entriesFor(ctx, ids)) {
    if (out.length >= limit) break;
    const gender = e.lexeme.features[genderFeature];
    if (gender === undefined) continue;
    const table: unknown = lang.articles.definite?.[String(gender)];
    if (!table || typeof table !== "object") continue;
    const forms = table as Record<string, unknown>;
    const articles = cases.map((c) => forms[c]);
    if (!articles.every((a): a is string => typeof a === "string")) continue;
    const askable = cases.map((_, i) => i).filter((i) => articles.filter((a) => a === articles[i]).length === 1);
    if (askable.length === 0) continue;
    const ci = askable[Math.floor(ctx.rng() * askable.length)];
    const options = [...new Set(articles)];
    out.push({
      shape: "choice",
      id: itemId(e.conceptId, `case-${cases[ci]}`),
      prompt: `___ ${e.lexeme.lemma} (${cases[ci]})`,
      options,
      answer: options.indexOf(articles[ci]),
    });
  }
  return out;
}
