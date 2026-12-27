import { useState } from "react";
import { version } from "../../package.json";
import { t, useUiLang, type UiLang } from "../i18n";
import { auth as hubAuth } from "../services/hub";
import { AccountSection, type AccountAuth } from "./settings/AccountSection";
import { CoursesSection } from "./settings/CoursesSection";
import { ModeSection } from "./settings/ModeSection";
import { PrivacySection } from "./settings/PrivacySection";
import { SessionSection } from "./settings/SessionSection";
import { ThemesSection } from "./settings/ThemesSection";
import config from "./settings/settings.config.json";
import { SaveProvider, useSave } from "./settings/useSave";
import { useLanguages, type IndexSource } from "./settings/useLanguages";
import "./settings/settings.css";

type SectionId = (typeof config.sections)[number];
const SECTIONS = config.sections as readonly SectionId[];

export interface SettingsPageProps {
  /** Source of the content index (the built content by default). */
  loader?: IndexSource;
  auth?: AccountAuth;
}

/* Saving / saved / error / refusal, in one live region so it is announced. */
function Feedback({ lang }: { lang: UiLang }) {
  const { status, message } = useSave();
  return (
    <div className="settings-feedback" role="status" aria-live="polite">
      {status === "saving" && <span className="pb-muted">{t("settings.saving", lang)}</span>}
      {status === "saved" && <span className="pb-settings__toast-inline pb-tag pb-tag--ok">{t("settings.saved", lang)}</span>}
      {status === "error" && <span className="pb-alert pb-alert--bad" role="alert">{t("settings.error", lang)}</span>}
      {message && <span className="pb-alert pb-alert--warn">{message}</span>}
    </div>
  );
}

function Panel({ id, lang, loader, auth }: { id: SectionId; lang: UiLang; loader?: IndexSource; auth: AccountAuth }) {
  const { options, failed } = useLanguages(lang, loader);
  switch (id) {
    case "courses": return <CoursesSection lang={lang} languages={options} failed={failed} />;
    case "mode": return <ModeSection lang={lang} />;
    case "themes": return <ThemesSection lang={lang} />;
    case "session": return <SessionSection lang={lang} />;
    case "privacy": return <PrivacySection lang={lang} />;
    case "account": return <AccountSection lang={lang} auth={auth} />;
  }
}

/* Pebble settings layout: a side menu from 1024 px, scrollable tabs on phones. One section is shown at a time. */
export function SettingsPage({ loader, auth }: SettingsPageProps) {
  const lang = useUiLang();
  const [section, setSection] = useState<SectionId>(SECTIONS[0]);

  return (
    <SaveProvider>
      <div className="pb-settings">
        <div className="pb-settings__head">
          <h1 className="pb-settings__title">{t("nav.settings", lang)}</h1>
          <p className="pb-settings__subtitle">{t("settings.subtitle", lang)}</p>
        </div>
        <nav className="pb-settings__nav" aria-label={t("settings.nav", lang)}>
          {SECTIONS.map((id) => (
            <button
              key={id}
              type="button"
              className="pb-settings__tab"
              aria-current={id === section ? "true" : undefined}
              onClick={() => setSection(id)}
            >
              {t(`settings.tab.${id}`, lang)}
            </button>
          ))}
        </nav>
        <div className="pb-settings__panels">
          <section className="pb-settings__section" aria-labelledby={`settings-${section}`}>
            <Panel id={section} lang={lang} loader={loader} auth={auth ?? hubAuth} />
          </section>
          <Feedback lang={lang} />
          <p className="pb-small pb-muted settings-version">{t("settings.version", { version }, lang)}</p>
        </div>
      </div>
    </SaveProvider>
  );
}
