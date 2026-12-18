import { gamesByTheme } from "../../games/registry";
import { THEME_IDS } from "../../games/types";
import { t, type UiLang } from "../../i18n";
import { useFlags, useSettings } from "../../state";
import { changeGame, changeTheme, gameOffByAdmin, themeOffByAdmin, type Change } from "./logic";
import { useSave } from "./useSave";

interface SwitchProps { label: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }

function Switch({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <label className="pb-switch">
      <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="pb-switch__track" />
    </label>
  );
}

/* Each theme and each game can be turned off for this player; the admin's global switches show as disabled with a reason. */
export function ThemesSection({ lang }: { lang: UiLang }) {
  const { settings, update } = useSettings();
  const { flags } = useFlags();
  const save = useSave();

  const apply = (change: Change) => {
    if ("blocked" in change) { save.note(t(`settings.themes.${change.blocked}`, lang)); return; }
    save.note(null);
    void save.run(() => update(change.patch));
  };

  return (
    <>
      <h2 className="pb-settings__section-title" id="settings-themes">{t("settings.themes.title", lang)}</h2>
      <p className="pb-settings__section-hint">{t("settings.themes.hint", lang)}</p>
      {THEME_IDS.map((theme) => {
        const adminOff = themeOffByAdmin(flags, theme);
        const themeOn = !adminOff && !settings.disabledThemes.includes(theme);
        const name = t(`games.theme.${theme}`, lang);
        return (
          <section key={theme} className="settings-theme" aria-label={name}>
            <div className="pb-setting">
              <span>
                <span className="pb-setting__label">{name}</span>
                {adminOff && <span className="pb-setting__hint">{t("settings.themes.adminOff", lang)}</span>}
              </span>
              <span className="pb-setting__control">
                <Switch label={name} checked={themeOn} disabled={adminOff} onChange={(on) => apply(changeTheme(settings, flags, theme, on))} />
              </span>
            </div>
            <div className="settings-games">
              {gamesByTheme(theme).map((g) => {
                const off = gameOffByAdmin(flags, g);
                const title = t(g.titleKey, lang);
                const own = !settings.disabledGames.includes(g.id);
                return (
                  <div key={g.id} className="settings-game">
                    <span>
                      <span className="pb-setting__label">{title}</span>
                      {off && !adminOff && <span className="pb-setting__hint">{t("settings.themes.adminOff", lang)}</span>}
                    </span>
                    <Switch
                      label={title}
                      checked={!off && own && themeOn}
                      disabled={off || !themeOn}
                      onChange={(on) => apply(changeGame(settings, flags, g.id, on))}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
