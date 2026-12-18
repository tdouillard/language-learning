import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { createContentLoader } from "../content/loader";
import { isImplemented } from "../games/registry";
import type { UiLang } from "../i18n";
import { useFlags } from "../state";
import { AdminView, type LanguageOption } from "./admin/AdminView";

const loader = createContentLoader();

/** Languages present in the built content (adding a language means adding content, never code). */
function useBuiltLanguages(lang: UiLang): LanguageOption[] {
  const [languages, setLanguages] = useState<LanguageOption[]>([]);
  useEffect(() => {
    let live = true;
    loader.index().then(
      (idx) => live && setLanguages(idx.languages.map((l) => ({ code: l.code, name: l.name[lang] ?? l.name.en ?? l.code }))),
      () => live && setLanguages([]),
    );
    return () => { live = false; };
  }, [lang]);
  return languages;
}

/** The router only mounts this for admins; the check is repeated here and the database enforces the writes. */
export function AdminPage() {
  const { lang, role } = useOutletContext<{ lang: UiLang; role: string }>();
  const { flags, flagMeta, userId, setFlag } = useFlags();
  const languages = useBuiltLanguages(lang);
  return (
    <AdminView
      lang={lang} isAdmin={role === "admin"} flags={flags} setFlag={setFlag} languages={languages} isBuilt={isImplemented}
      flagMeta={flagMeta} currentUserId={userId}
    />
  );
}
