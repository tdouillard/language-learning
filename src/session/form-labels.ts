import type { UiLang } from "../i18n/dictionary";
import { resolveLang, t } from "../i18n/messages";

/* Labels of a lexeme's form cells in the UI language ("past.sg" -> "past, singular"), read from games.forms.<key>.
   A key with no label in any language is returned as it is. */
export function formLabeller(lang: string | undefined): (key: string) => string {
  const ui: UiLang = resolveLang(lang);
  return (key) => {
    const full = `games.forms.${key}`;
    const text = t(full, ui);
    return text === full ? key : text;
  };
}
