import { t, type UiLang } from "../i18n";
import { auth, isSupabaseConfigured } from "../services/hub";

/* Shown while signed out: one button that sends the browser to the Hub. */
export function SignInPage({ lang }: { lang: UiLang }) {
  const ready = isSupabaseConfigured && auth.ssoEnabled;
  return (
    <main className="pb-view signin">
      <h1 className="pb-view__title">{t("signin.title", lang)}</h1>
      <p className="pb-view__sub">{t(ready ? "signin.text" : "signin.unconfigured", lang)}</p>
      <button type="button" className="pb-btn pb-btn--primary" disabled={!ready} onClick={() => void auth.signIn()}>
        {t("btn.signIn", lang)}
      </button>
    </main>
  );
}
