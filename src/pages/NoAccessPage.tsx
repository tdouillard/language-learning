import { HUB_URL } from "../services/hub";
import { t, type UiLang } from "../i18n";

/* The kit's "no access" card for a signed-in user whose token does not list this app (App puts it in the frame). */
export function NoAccessPage({ lang }: { lang: UiLang }) {
  return (
    <div className="signin">
      <hub-no-access hub-url={HUB_URL} app-name={t("noaccess.app", lang)} />
    </div>
  );
}
