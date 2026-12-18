import { useEffect, useRef } from "react";
import { setUiLang, useUiLang, type UiLang } from "../i18n";
import { useSettings } from "../state";

/* Keeps the saved preference (`settings.uiLang`) and the app's language in step, in both directions:
   a saved choice wins at start; a change made in the app is saved; a change of the saved value is applied.
   A null preference means "follow the Hub / browser", so the Hub default is never written back by itself. */
export function useUiLangSync(): void {
  const lang = useUiLang();
  const { settings, isLoading, update } = useSettings();
  const stored = settings.uiLang;
  const prev = useRef<{ lang: UiLang; stored: UiLang | null } | null>(null);

  useEffect(() => {
    if (isLoading) return;
    const before = prev.current;
    prev.current = { lang, stored };
    if (!before) {
      if (stored && stored !== lang) setUiLang(stored);
    } else if (stored !== before.stored) {
      if (stored && stored !== lang) setUiLang(stored);
    } else if (lang !== before.lang && lang !== stored) {
      void update({ uiLang: lang });
    }
  }, [lang, stored, isLoading, update]);
}
