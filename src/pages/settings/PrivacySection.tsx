import { useState, type FormEvent } from "react";
import { t, type UiLang } from "../../i18n";
import { useProfile } from "../../state";
import config from "./settings.config.json";
import { useSave } from "./useSave";

/* Community dashboard opt-in (off by default) and the display name shown there. */
export function PrivacySection({ lang }: { lang: UiLang }) {
  const { profile, update } = useProfile();
  const save = useSave();
  const [pending, setPending] = useState<boolean | null>(null); // optimistic value while the save runs
  const [draft, setDraft] = useState<string | null>(null);
  const optIn = pending ?? profile?.dashboard_opt_in ?? false;
  const name = draft ?? profile?.display_name ?? "";
  const changed = name.trim() !== (profile?.display_name ?? "");

  const toggle = async (on: boolean) => {
    setPending(on);
    await save.run(() => update({ dashboard_opt_in: on }));
    setPending(null);
  };
  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    if (await save.run(() => update({ display_name: name.trim() }))) setDraft(null);
  };

  return (
    <>
      <h2 className="pb-settings__section-title" id="settings-privacy">{t("settings.privacy.title", lang)}</h2>
      <p className="pb-settings__section-hint">{t("settings.privacy.hint", lang)}</p>

      <div className="pb-setting">
        <span>
          <span className="pb-setting__label">{t("settings.privacy.optIn", lang)}</span>
          <span className="pb-setting__hint">{t("settings.privacy.optInHint", lang)}</span>
        </span>
        <span className="pb-setting__control">
          <label className="pb-switch">
            <input
              type="checkbox" role="switch" aria-label={t("settings.privacy.optIn", lang)} checked={optIn}
              onChange={(e) => void toggle(e.target.checked)}
            />
            <span className="pb-switch__track" />
          </label>
        </span>
      </div>

      <div className="settings-explain">
        <p className="pb-setting__label">{t("settings.privacy.sharedTitle", lang)}</p>
        <ul>
          {["name", "languages", "words", "achievements"].map((k) => <li key={k}>{t(`settings.privacy.shared.${k}`, lang)}</li>)}
        </ul>
        <p className="pb-muted pb-small">{t("settings.privacy.notShared", lang)}</p>
      </div>

      <form className="pb-setting" onSubmit={(e) => void saveName(e)}>
        <span>
          <label className="pb-setting__label" htmlFor="settings-name">{t("settings.privacy.name", lang)}</label>
          <span className="pb-setting__hint">{t("settings.privacy.nameHint", lang)}</span>
        </span>
        <span className="pb-setting__control">
          <input
            id="settings-name" className="pb-input" value={name} maxLength={config.displayNameMax}
            autoComplete="nickname" onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="pb-btn pb-btn--primary" disabled={!changed || !name.trim()}>
            {t("settings.privacy.saveName", lang)}
          </button>
        </span>
      </form>
    </>
  );
}
