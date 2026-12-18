import { useState } from "react";
import { setUiLang, t, UI_LANGS, useUiLang, type UiLang } from "../../i18n";
import { useSettings } from "../../state";
import config from "./settings.config.json";
import { useSave } from "./useSave";

const LENGTHS = config.sessionLengths as readonly ("short" | "normal" | "long")[];
const PCT = 100;

/* Session length, audio, reduced motion and the interface language (applied at once, kept in the settings). */
export function SessionSection({ lang }: { lang: UiLang }) {
  const { settings, update } = useSettings();
  const save = useSave();
  const current = useUiLang();
  const [volume, setVolume] = useState<number | null>(null); // local while dragging, saved on release
  const shown = volume ?? settings.audioVolume;
  const commitVolume = () => {
    if (volume === null) return;
    const next = volume;
    setVolume(null);
    void save.run(() => update({ audioVolume: next }));
  };

  return (
    <>
      <h2 className="pb-settings__section-title" id="settings-session">{t("settings.session.title", lang)}</h2>

      <div className="pb-setting">
        <span>
          <span className="pb-setting__label" id="len-label">{t("settings.session.length", lang)}</span>
          <span className="pb-setting__hint">{t("settings.session.lengthHint", lang)}</span>
        </span>
        <span className="pb-setting__control">
          <span className="pb-seg" role="radiogroup" aria-labelledby="len-label">
            {LENGTHS.map((len) => (
              <label key={len}>
                <input
                  type="radio" name="sessionLength" checked={settings.sessionLength === len}
                  onChange={() => void save.run(() => update({ sessionLength: len }))}
                />
                <span>{t(`settings.session.${len}`, lang)}</span>
              </label>
            ))}
          </span>
        </span>
      </div>

      <div className="pb-setting">
        <span className="pb-setting__label">{t("settings.session.audio", lang)}</span>
        <span className="pb-setting__control">
          <label className="pb-switch">
            <input
              type="checkbox" role="switch" aria-label={t("settings.session.audio", lang)} checked={settings.audioOn}
              onChange={(e) => void save.run(() => update({ audioOn: e.target.checked }))}
            />
            <span className="pb-switch__track" />
          </label>
        </span>
      </div>

      <div className="pb-setting">
        <label className="pb-setting__label" htmlFor="settings-volume">
          {t("settings.session.volume", lang)} <span className="pb-muted">{Math.round(shown * PCT)}%</span>
        </label>
        <span className="pb-setting__control">
          <input
            id="settings-volume" type="range" className="pb-range" disabled={!settings.audioOn}
            min={config.volume.min} max={config.volume.max} step={config.volume.step} value={shown}
            onChange={(e) => setVolume(Number(e.target.value))}
            onPointerUp={commitVolume} onKeyUp={commitVolume} onBlur={commitVolume}
          />
        </span>
      </div>

      <div className="pb-setting">
        <span>
          <span className="pb-setting__label">{t("settings.session.motion", lang)}</span>
          <span className="pb-setting__hint">{t("settings.session.motionHint", lang)}</span>
        </span>
        <span className="pb-setting__control">
          <label className="pb-switch">
            <input
              type="checkbox" role="switch" aria-label={t("settings.session.motion", lang)} checked={settings.reducedMotion}
              onChange={(e) => void save.run(() => update({ reducedMotion: e.target.checked }))}
            />
            <span className="pb-switch__track" />
          </label>
        </span>
      </div>

      <div className="pb-setting">
        <label className="pb-setting__label" htmlFor="settings-lang">{t("settings.session.language", lang)}</label>
        <span className="pb-setting__control">
          <select
            id="settings-lang" className="pb-select" value={current}
            onChange={(e) => {
              const next = setUiLang(e.target.value);
              void save.run(() => update({ uiLang: next }));
            }}
          >
            {UI_LANGS.map((l) => <option key={l} value={l}>{t(`settings.lang.${l}`, l)}</option>)}
          </select>
        </span>
      </div>
    </>
  );
}
