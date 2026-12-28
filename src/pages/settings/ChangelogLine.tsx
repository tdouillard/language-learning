import { useEffect, useRef } from "react";
import { version } from "../../../package.json";
import { useUiLang } from "../../i18n";
import { changelogLabels } from "../../i18n/changelogLabels";

/* The changelog is read only when the panel opens: its own chunk, the CHANGELOG.md file as text. */
const loadChangelog = () => import("../../../CHANGELOG.md?raw").then((module) => module.default);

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
    <hub-changelog ref={ref} className="settings-version" version={version} app-id="language-learning" lang={lang} />
  );
}
