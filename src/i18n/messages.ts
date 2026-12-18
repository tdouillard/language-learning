import { DICTIONARIES, UI_LANGS, type UiLang } from "./dictionary";

export type MessageKey = string;
export type MessageParams = Record<string, string | number>;
export const FALLBACK_LANG: UiLang = "en";

export function isUiLang(value: unknown): value is UiLang {
  return typeof value === "string" && (UI_LANGS as readonly string[]).includes(value);
}

/* A supported UI language, or the fallback. */
export function resolveLang(value: unknown): UiLang {
  return isUiLang(value) ? value : FALLBACK_LANG;
}

const rules = new Map<UiLang, Intl.PluralRules>();
function pluralCategory(lang: UiLang, n: number): Intl.LDMLPluralRule {
  let r = rules.get(lang);
  if (!r) rules.set(lang, (r = new Intl.PluralRules(lang)));
  return r.select(n);
}

function lookup(key: string, lang: UiLang): string | undefined {
  return DICTIONARIES[lang][key] ?? DICTIONARIES[FALLBACK_LANG][key];
}

/* Plural forms live in keys with suffixes (_one, _other, …); `n` picks the form. The bare key is the last resort. */
function resolveKey(key: string, lang: UiLang, params?: MessageParams): string | undefined {
  const n = params?.n;
  if (typeof n === "number") {
    const cat = pluralCategory(lang, n);
    const hit = lookup(`${key}_${cat}`, lang) ?? lookup(`${key}_other`, lang);
    if (hit !== undefined) return hit;
  }
  return lookup(key, lang);
}

export function interpolate(text: string, params?: MessageParams): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

/* t(key), t(key, params), t(key, lang) and t(key, params, lang). Falls back to en, then to the key itself. */
export function t(key: MessageKey, second?: UiLang | MessageParams, third?: UiLang): string {
  const params = typeof second === "object" ? second : undefined;
  const lang = resolveLang(typeof second === "string" ? second : (third ?? currentLang()));
  return interpolate(resolveKey(key, lang, params) ?? key, params);
}

let currentLang: () => UiLang = () => FALLBACK_LANG;
/* Wired by lang.ts so t() without an explicit language follows the chosen one. */
export function bindCurrentLang(fn: () => UiLang): void {
  currentLang = fn;
}
