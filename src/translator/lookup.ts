import type { Lexeme } from "../content/types";

/* What a tapped word resolves to in the course lexicon. */
export interface LookupResult {
  lemma: string;
  concept: string;
  article?: string;
  gender?: string;
  forms: Record<string, string>;
}

export type LookupFn = (word: string, lang: string) => LookupResult | null;
export type AddWordFn = (word: string, lang: string, entry: LookupResult | null) => void | Promise<void>;

export const noopAddWord: AddWordFn = () => undefined;
export const noopLookup: LookupFn = () => null;

const fold = (s: string) => s.toLocaleLowerCase();

/* Default lookup over a loaded lexicon: matches the lemma or any inflected form. `articleOf` is optional because
   how articles derive from features is per-language data owned by the course. */
export function lexiconLookup(lexicon: Lexeme[], articleOf?: (l: Lexeme) => string | undefined): LookupFn {
  const index = new Map<string, Lexeme>();
  for (const lx of lexicon) {
    index.set(fold(lx.lemma), lx);
    for (const form of Object.values(lx.forms)) if (!index.has(fold(form))) index.set(fold(form), lx);
  }
  return (word) => {
    const lx = index.get(fold(word));
    if (!lx) return null;
    const gender = typeof lx.features.gender === "string" ? lx.features.gender : undefined;
    return { lemma: lx.lemma, concept: lx.concept, gender, article: articleOf?.(lx), forms: lx.forms };
  };
}
