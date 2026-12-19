import type { ReactNode } from "react";
import { t, type UiLang } from "../i18n";
import { ProfileMenu } from "./ProfileMenu";

/* The Pebble frame every screen sits in, signed in or not: a top bar with the brand and the Hub account menu (which offers
   "Sign in" when signed out), then the content. The full app adds its tab bar / side menu (`nav`) and course chips (`switcher`). */
export function AppFrame({ lang, nav, switcher, children }: { lang: UiLang; nav?: ReactNode; switcher?: ReactNode; children: ReactNode }) {
  return (
    <div className={nav ? "pb-app" : "pb-app pb-app--bare"}>
      <a className="skip-link" href="#main">{t("nav.skip", lang)}</a>
      <header className="pb-top">
        <div className="shell-top">
          <span className="shell-brand">{t("app.name", lang)}</span>
          {switcher}
          <ProfileMenu lang={lang} />
        </div>
      </header>
      {nav}
      <main className="pb-main" id="main" tabIndex={-1}>
        <div className="pb-view">{children}</div>
      </main>
    </div>
  );
}
