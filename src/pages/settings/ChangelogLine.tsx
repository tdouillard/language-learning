import { useEffect, useRef } from "react";
import { version } from "../../../package.json";
import { useUiLang } from "../../i18n";
import { changelogLabels } from "../../i18n/changelogLabels";

/* The changelog files, each in its own chunk, read as text when the panel opens: CHANGELOG.md in English, and the translation of
   the page's language (CHANGELOG.<lang>.md). langs lists the translated ones, so the panel only asks for those. */
const FILES = {
  en: () => import("../../../CHANGELOG.md?raw"),
  fr: () => import("../../../CHANGELOG.fr.md?raw"),
  de: () => import("../../../CHANGELOG.de.md?raw"),
  nl: () => import("../../../CHANGELOG.nl.md?raw"),
} as const;

/* The Markdown of a changelog: "en" for CHANGELOG.md, the language for its translation. */
const loadChangelog = (lang: string) => {
  const file = FILES[lang as keyof typeof FILES];
  return file ? file().then((module) => module.default) : Promise.reject(new Error(`no changelog for ${lang}`));
};

/* The app version, which opens the "What's new" panel of <hub-changelog>. The app id keys the "seen" memory of the dot. */
export function ChangelogLine() {
  const ref = useRef<HTMLElement>(null);
  const lang = useUiLang();

  // Properties, not attributes: React 18 does not set properties on custom elements.
  useEffect(() => {
    if (ref.current) Object.assign(ref.current, { load: loadChangelog });
  }, []);
  useEffect(() => {
    if (ref.current) Object.assign(ref.current, { labels: changelogLabels(lang) });
  }, [lang]);

  return (
    <hub-changelog
      ref={ref}
      className="settings-version"
      version={version}
      app-id="language-learning"
      lang={lang}
      langs="fr de nl"
    />
  );
}
