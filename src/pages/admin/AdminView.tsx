import { useState } from "react";
import { GAMES } from "../../games/registry";
import { THEME_IDS } from "../../games/types";
import { t, type UiLang } from "../../i18n";
import type { FlagMeta } from "../../services/repo";
import { FEATURE_KEYS, isEnabled, type Flags } from "../../services/settings";
import { FlagSwitch } from "./FlagSwitch";
import { summarize } from "./summary";
import { useAdminFlags, type SetFlag } from "./useAdminFlags";
import "./admin.css";

export interface LanguageOption { code: string; name: string }

interface AdminViewProps {
  lang: UiLang;
  isAdmin: boolean;
  flags: Flags;
  setFlag: SetFlag;
  languages: LanguageOption[];
  isBuilt: (gameId: string) => boolean;
  now?: () => Date;
  /** Who last changed each flag row and when, from the database. */
  flagMeta?: FlagMeta;
  currentUserId?: string;
}

const timeText = (d: Date, lang: UiLang) => d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
const dateTimeText = (d: Date, lang: UiLang) =>
  d.toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" });

export function AdminView({ lang, isAdmin, flags: server, setFlag, languages, isBuilt, now, flagMeta = {}, currentUserId }: AdminViewProps) {
  const { flags, status, changedAt, change, resetAll } = useAdminFlags(server, setFlag, now);
  const [confirming, setConfirming] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  if (!isAdmin) {
    return (
      <section className="pb-view__head" role="alert">
        <h1 className="pb-view__title">{t("admin.noAccess.title", lang)}</h1>
        <p className="pb-view__sub">{t("admin.noAccess.text", lang)}</p>
      </section>
    );
  }

  const summary = summarize(flags, languages.map((l) => l.code), isBuilt);
  const lastLine = (...keys: (keyof Flags)[]) => {
    const dates = keys.map((k) => changedAt[k]).filter((d): d is Date => !!d);
    const latest = dates.length > 0 ? dates.reduce((a, b) => (a > b ? a : b)) : null;
    // A change made in this session is newer than anything the database reported before it.
    if (latest) return t("admin.lastChanged", { time: timeText(latest, lang) }, lang);
    const stored = keys.map((k) => flagMeta[k]).filter((m): m is NonNullable<typeof m> => !!m);
    if (stored.length === 0) return t("admin.neverChanged", lang);
    const last = stored.reduce((a, b) => (a.updated_at > b.updated_at ? a : b));
    const who = !last.updated_by ? t("admin.byUnknown", lang)
      : last.updated_by === currentUserId ? t("admin.byYou", lang) : last.updated_by.slice(0, 8);
    return t("admin.lastChangedBy", { who, when: dateTimeText(new Date(last.updated_at), lang) }, lang);
  };
  const statusText = status === "idle" ? "" : t(`admin.${status}`, lang);

  const doReset = async () => {
    setConfirming(false);
    await resetAll();
    setResetDone(true);
  };

  return (
    <div className="pb-stack admin">
      <section className="pb-view__head">
        <h1 className="pb-view__title">{t("admin.title", lang)}</h1>
        <p className="pb-view__sub">{t("admin.subtitle", lang)}</p>
        <p className="admin-status pb-small" role="status" aria-live="polite">{statusText}</p>
      </section>

      <section className="pb-card pb-card--pad" aria-labelledby="admin-features">
        <h2 className="pb-card__title" id="admin-features">{t("admin.features.title", lang)}</h2>
        <p className="pb-muted pb-small">{t("admin.features.hint", lang)} {lastLine("features")}</p>
        <ul className="admin-list">
          {FEATURE_KEYS.map((k) => (
            <FlagSwitch
              key={k} flagId={`feature:${k}`} lang={lang} label={t(`admin.feature.${k}`, lang)} checked={flags.features[k]}
              onChange={(v) => void change("features", { ...flags.features, [k]: v })}
            />
          ))}
        </ul>
      </section>

      <section className="pb-card pb-card--pad" aria-labelledby="admin-themes">
        <h2 className="pb-card__title" id="admin-themes">{t("admin.themes.title", lang)}</h2>
        <p className="pb-muted pb-small">{t("admin.themes.hint", lang)} {lastLine("themes")}</p>
        <ul className="admin-list">
          {THEME_IDS.map((id) => (
            <FlagSwitch
              key={id} flagId={`theme:${id}`} lang={lang} label={t(`games.theme.${id}`, lang)} checked={isEnabled(flags.themes, id)}
              onChange={(v) => void change("themes", { ...flags.themes, [id]: v })}
            />
          ))}
        </ul>
      </section>

      <section className="pb-card pb-card--pad" aria-labelledby="admin-games">
        <h2 className="pb-card__title" id="admin-games">{t("admin.games.title", lang)}</h2>
        <p className="pb-muted pb-small">{t("admin.games.hint", lang)} {lastLine("games")}</p>
        {THEME_IDS.map((theme) => (
          <div key={theme} className="admin-theme">
            <h3 className="pb-eyebrow">{t(`games.theme.${theme}`, lang)}</h3>
            <ul className="admin-list">
              {GAMES.filter((g) => g.theme === theme).map((g) => {
                const hidden = !isEnabled(flags.themes, theme);
                const note = [
                  isBuilt(g.id) ? `✓ ${t("admin.games.built", lang)}` : `… ${t("admin.games.notBuilt", lang)}`,
                  hidden ? t("admin.games.hiddenByTheme", lang) : "",
                ].filter(Boolean).join(" · ");
                return (
                  <FlagSwitch
                    key={g.id} flagId={`game:${g.id}`} lang={lang} label={t(g.titleKey, lang)} note={note}
                    checked={isEnabled(flags.games, g.id)}
                    onChange={(v) => void change("games", { ...flags.games, [g.id]: v })}
                  />
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="pb-card pb-card--pad" aria-labelledby="admin-languages">
        <h2 className="pb-card__title" id="admin-languages">{t("admin.languages.title", lang)}</h2>
        <p className="pb-muted pb-small">{t("admin.languages.hint", lang)} {lastLine("languages")}</p>
        {languages.length === 0 ? (
          <p className="pb-muted">{t("admin.languages.empty", lang)}</p>
        ) : (
          <ul className="admin-list">
            {languages.map((l) => (
              <FlagSwitch
                key={l.code} flagId={`language:${l.code}`} lang={lang} label={`${l.name} (${l.code})`} checked={isEnabled(flags.languages, l.code)}
                onChange={(v) => void change("languages", { ...flags.languages, [l.code]: v })}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="pb-card pb-card--pad" aria-labelledby="admin-summary">
        <h2 className="pb-card__title" id="admin-summary">{t("admin.summary.title", lang)}</h2>
        <ul className="admin-summary">
          <li>{t("admin.summary.features", { on: summary.featuresOn, total: summary.featuresTotal }, lang)}</li>
          <li>{t("admin.summary.themes", { on: summary.themesOn, total: summary.themesTotal }, lang)}</li>
          <li>{t("admin.summary.games", { playable: summary.gamesPlayable, built: summary.gamesBuilt, total: summary.gamesTotal }, lang)}</li>
          <li>{t("admin.summary.languages", { on: summary.languagesOn, total: summary.languagesTotal }, lang)}</li>
        </ul>
      </section>

      <section className="pb-card pb-card--pad">
        {confirming ? (
          <div className="admin-actions" role="alertdialog" aria-label={t("admin.reset.button", lang)}>
            <p>{t("admin.reset.confirm", lang)}</p>
            <button type="button" className="pb-btn pb-btn--primary" onClick={() => void doReset()}>{t("admin.reset.yes", lang)}</button>
            <button type="button" className="pb-btn" onClick={() => setConfirming(false)}>{t("admin.reset.cancel", lang)}</button>
          </div>
        ) : (
          <div className="admin-actions">
            <button type="button" className="pb-btn" onClick={() => { setResetDone(false); setConfirming(true); }}>
              {t("admin.reset.button", lang)}
            </button>
            {resetDone && status !== "error" && <span className="pb-muted" role="status">{t("admin.reset.done", lang)}</span>}
          </div>
        )}
      </section>
    </div>
  );
}
