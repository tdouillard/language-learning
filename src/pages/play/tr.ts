import { t } from "../../i18n";
import type { MessageKey, UiLang } from "../../i18n";

/** t() for the play namespace (keys live in src/i18n/locales/<lang>/play.json) with `{name}` interpolation. */
export function tr(key: string, lang: UiLang, params?: Record<string, string | number>): string {
  const text = t(key as MessageKey, lang);
  return params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;
}
