import { useCallback } from "react";
import { t, useUiLang } from "../../i18n";
import type { MessageParams } from "../../i18n";

const FEATURE_PREFIX = "test.feature.";

/**
 * t() bound to the current UI language; keys live in src/i18n/locales/<lang>/test.json under "test.".
 * A language-declared feature without a translation (a new language's own feature) shows its declared name.
 */
export function useT(): (key: string, params?: MessageParams) => string {
  const lang = useUiLang();
  return useCallback((key, params = {}) => {
    const text = t(key, params, lang);
    return text === key && key.startsWith(FEATURE_PREFIX) ? key.slice(FEATURE_PREFIX.length) : text;
  }, [lang]);
}
