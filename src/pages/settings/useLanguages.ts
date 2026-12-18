import { useEffect, useState } from "react";
import { createContentLoader, type ContentLoader } from "../../content/loader";
import type { Localized } from "../../content/types";
import type { UiLang } from "../../i18n";

export interface LanguageOption { code: string; name: string }
export type IndexSource = Pick<ContentLoader, "index">;

const defaultLoader = createContentLoader();
const nameIn = (n: Localized, lang: UiLang): string => (n as Record<string, string | undefined>)[lang] ?? n.en;

/** Languages present in the built content index (any of them can be learned from any other). `null` while loading. */
export function useLanguages(lang: UiLang, loader: IndexSource = defaultLoader): { options: LanguageOption[] | null; failed: boolean } {
  const [raw, setRaw] = useState<{ code: string; name: Localized }[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loader.index().then(
      (idx) => live && setRaw(idx.languages),
      () => live && setFailed(true),
    );
    return () => { live = false; };
  }, [loader]);
  return { options: raw ? raw.map((l) => ({ code: l.code, name: nameIn(l.name, lang) })) : null, failed };
}
