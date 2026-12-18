import { useEffect, useState } from "react";
import { createContentLoader } from "../content/loader";
import type { ContentIndex } from "../content/types";
import type { UiLang } from "../i18n";

const loader = createContentLoader();

export interface LanguageOption { code: string; name: string }

/** The languages that exist in the built content index (data-driven: a new content folder shows up here). */
export function useLanguages(ui: UiLang, enabled: (code: string) => boolean = () => true) {
  const [index, setIndex] = useState<ContentIndex | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loader.index().then((i) => live && setIndex(i), () => live && setFailed(true));
    return () => { live = false; };
  }, []);
  const options: LanguageOption[] = (index?.languages ?? [])
    .filter((l) => enabled(l.code))
    .map((l) => ({ code: l.code, name: l.name[ui] ?? l.name.en }));
  return { options, loading: index === null && !failed, failed };
}

export { loader as contentLoader };
