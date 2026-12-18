import type { Language, Lexeme } from "../content/types";

/* The definite article of a lexeme, read from the language's own data: the feature flagged `display: article`
   (e.g. gender) picks the row of `articles.definite`; a case table uses its nominative (or first) form. */
export function definiteArticle(language: Language): (lx: Lexeme) => string | undefined {
  const featureName = Object.entries(language.features).find(([, f]) => f.display === "article")?.[0];
  const table = language.articles.definite;
  return (lx) => {
    if (!featureName || !table) return undefined;
    const cell = table[String(lx.features[featureName])];
    if (typeof cell === "string") return cell;
    if (cell && typeof cell === "object") return cell.nom ?? Object.values(cell).find((v) => typeof v === "string") ?? undefined;
    return undefined;
  };
}
