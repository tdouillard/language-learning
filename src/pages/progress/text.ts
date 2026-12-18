import { t, type UiLang } from "../../i18n";
import type { Localized } from "../../content/types";

export type Tr = (key: string, params?: Record<string, string | number>) => string;

/** t() bound to one UI language, for the progress.* keys. */
export const makeTr = (lang: UiLang): Tr => (key, params) => t(key.startsWith("games.") ? key : `progress.${key}`, params ?? {}, lang);

export const loc = (l: Localized | undefined, lang: UiLang): string => l?.[lang] ?? l?.en ?? "";

export const PCT = 100;
export const pct = (ratio: number): number => Math.round(ratio * PCT);

export const fmtDate = (iso: string, lang: UiLang): string =>
  new Date(iso).toLocaleDateString(lang, { year: "numeric", month: "short", day: "numeric" });
