import type { ChoiceItem } from "../../games/types";
import type { Language } from "../types";
import cfg from "./generators.config.json";
import { entriesFor, itemId, placeAnswer, sample } from "./context";
import type { GenContext } from "./context";

/**
 * Paradigm axes of a language: the declared verb features with non-boolean values, in declaration order
 * (booleans such as `irregular` or `separable` classify a verb, they do not inflect it).
 * A verb form lives under `forms["<axis value>.<axis value>"]`, e.g. de `sg.1`.
 */
export function paradigmAxes(language: Language): string[][] {
  return Object.values(language.features)
    .filter((f) => f.appliesTo.includes("verb") && f.values.every((v) => typeof v !== "boolean"))
    .map((f) => f.values.map(String));
}

export function paradigmCells(language: Language): string[] {
  return paradigmAxes(language).reduce<string[]>(
    (cells, values) => (cells.length ? cells.flatMap((c) => values.map((v) => `${c}.${v}`)) : values),
    [],
  );
}

const pronounTokens = (language: Language, cell: string): string[] =>
  (language.pronouns?.[cell] ?? cell).split("/").map((p) => p.trim().toLowerCase());

/**
 * Two cells are homonyms when their subject pronouns overlap (en `you` for sg.2 and pl.2, or de sg.3 `er/sie/es`
 * against pl.3 `sie`; alternatives are separated by `/`). A form of a homonym cell is also a correct answer for the
 * prompt, so it must never be offered as a distractor.
 */
export function sharesPronoun(language: Language, a: string, b: string): boolean {
  if (a === b) return true;
  const tokens = pronounTokens(language, b);
  return pronounTokens(language, a).some((p) => tokens.includes(p));
}

/**
 * Conjugation drills: "ich ___ (gehen)" with the verb's other declared forms as options.
 * Cells come from the declared verb features; the subject pronoun from `language.pronouns`.
 * One item per (verb, cell), cells interleaved across verbs so a short session covers several verbs.
 */
export function conjugationChoice(ctx: GenContext, ids: readonly string[], limit: number): ChoiceItem[] {
  const lang = ctx.target.language;
  const cells = paradigmCells(lang);
  if (cells.length < 2) return [];
  const verbs = entriesFor(ctx, ids).filter((e) => e.concept?.pos === "verb" && cells.every((c) => e.lexeme.forms[c]));
  const queue = verbs.map((v) => ({ v, cells: sample(cells, cells.length, ctx.rng) }));
  const out: ChoiceItem[] = [];
  for (let round = 0; round < cells.length && out.length < limit; round++) {
    for (const { v, cells: order } of queue) {
      if (out.length >= limit) break;
      const cell = order[round];
      const answer = v.lexeme.forms[cell];
      const taken = new Set(cells.filter((c) => sharesPronoun(lang, cell, c)).map((c) => v.lexeme.forms[c]));
      const others = [...new Set(cells.map((c) => v.lexeme.forms[c]).filter((f) => !taken.has(f)))];
      if (others.length === 0) continue;
      const { options, answer: idx } = placeAnswer(answer, sample(others, cfg.choiceOptions - 1, ctx.rng), ctx.rng);
      const subject = lang.pronouns?.[cell] ?? cell;
      out.push({ shape: "choice", id: itemId(v.conceptId, `conj-${cell}`), prompt: `${subject} ___ (${v.lexeme.lemma})`, options, answer: idx });
    }
  }
  return out;
}
