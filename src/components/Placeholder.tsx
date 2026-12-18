import { useOutletContext } from "react-router";
import { t, type MessageKey, type UiLang } from "../i18n";

/* Shared body of the not-yet-built pages: a title and one line of text. */
export function Placeholder({ titleKey, textKey }: { titleKey: MessageKey; textKey: MessageKey }) {
  const { lang } = useOutletContext<{ lang: UiLang }>();
  return (
    <section className="pb-view__head">
      <h1 className="pb-view__title">{t(titleKey, lang)}</h1>
      <p className="pb-view__sub">{t(textKey, lang)}</p>
      <p className="pb-view__sub">{t("page.soon", lang)}</p>
    </section>
  );
}
