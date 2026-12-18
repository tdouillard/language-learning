import { THEME_IDS } from "../../games/types";
import { t, type UiLang } from "../../i18n";
import { useFlags, useSettings } from "../../state";
import { availableGames, availableSkills, toggleList } from "./logic";
import { useSave } from "./useSave";

/* Recommended (the app chooses) or manual: preferred skills and game types, from the games the player has left on. */
export function ModeSection({ lang }: { lang: UiLang }) {
  const { settings, update } = useSettings();
  const { flags } = useFlags();
  const save = useSave();
  const games = availableGames(settings, flags);
  const skills = availableSkills(games);
  const manual = settings.gameMode === "manual";
  const set = (mode: "recommended" | "manual") => void save.run(() => update({ gameMode: mode }));

  return (
    <>
      <h2 className="pb-settings__section-title" id="settings-mode">{t("settings.mode.title", lang)}</h2>
      <p className="pb-settings__section-hint">{t("settings.mode.hint", lang)}</p>
      <div role="radiogroup" aria-labelledby="settings-mode" className="settings-radios">
        {(["recommended", "manual"] as const).map((mode) => (
          <label key={mode} className="pb-check settings-radio">
            <input type="radio" name="gameMode" checked={settings.gameMode === mode} onChange={() => set(mode)} />
            <span>
              <span className="pb-setting__label">{t(`settings.mode.${mode}`, lang)}</span>
              <span className="pb-setting__hint">{t(`settings.mode.${mode}Hint`, lang)}</span>
            </span>
          </label>
        ))}
      </div>

      {manual && (
        <div className="settings-manual">
          <fieldset className="settings-fieldset">
            <legend className="pb-eyebrow">{t("settings.mode.skills", lang)}</legend>
            <div className="settings-chips">
              {skills.map((s) => {
                const id = s as (typeof settings.preferredSkills)[number];
                return (
                  <label key={s} className="pb-check settings-chip">
                    <input
                      type="checkbox"
                      checked={settings.preferredSkills.includes(id)}
                      onChange={() => void save.run(() => update({ preferredSkills: toggleList(settings.preferredSkills, id) }))}
                    />
                    <span>{t(`games.skill.${s}`, lang)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="settings-fieldset">
            <legend className="pb-eyebrow">{t("settings.mode.mechanics", lang)}</legend>
            <p className="pb-muted pb-small">{t("settings.mode.mechanicsHint", lang)}</p>
            {games.length === 0 && <p className="pb-muted">{t("settings.mode.noGames", lang)}</p>}
            {THEME_IDS.map((theme) => {
              const list = games.filter((g) => g.theme === theme);
              if (list.length === 0) return null;
              return (
                <div key={theme} className="settings-theme">
                  <h3 className="pb-eyebrow">{t(`games.theme.${theme}`, lang)}</h3>
                  <div className="settings-chips">
                    {list.map((g) => (
                      <label key={g.id} className="pb-check settings-chip">
                        <input
                          type="checkbox"
                          checked={settings.preferredMechanics.includes(g.mechanic)}
                          onChange={() => void save.run(() => update({ preferredMechanics: toggleList(settings.preferredMechanics, g.mechanic) }))}
                        />
                        <span>{t(g.titleKey, lang)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </fieldset>
        </div>
      )}
    </>
  );
}
