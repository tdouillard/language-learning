import { useMemo, useState } from "react";
import { t, type UiLang } from "../../i18n";
import type { CommunityStats } from "../../services/schemas";
import { PlayerCard } from "./PlayerCard";
import { languageShares, orderCards, type CardOrder } from "./order";
import "./community.css";

interface CommunityViewProps {
  lang: UiLang;
  /** The `dashboard` feature flag. */
  enabled: boolean;
  stats: CommunityStats | null;
  loading?: boolean;
  achievementTitles?: Record<string, string>;
  onOpenSettings: () => void;
}

const ORDERS: readonly CardOrder[] = ["alpha", "shuffle"];

function languageNamer(lang: UiLang): (code: string) => string {
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames([lang], { type: "language" }); } catch { names = null; }
  return (code) => { try { return names?.of(code) ?? code; } catch { return code; } };
}

/** Non-competitive dashboard: shared totals, a gentle language bar, and an alphabetical or shuffled gallery. */
export function CommunityView({ lang, enabled, stats, loading, achievementTitles = {}, onOpenSettings }: CommunityViewProps) {
  const [order, setOrder] = useState<CardOrder>("alpha");
  const cards = useMemo(() => orderCards(stats?.cards ?? [], order, lang), [stats, order, lang]);
  const shares = useMemo(() => (stats ? languageShares(stats) : []), [stats]);
  const nameOf = useMemo(() => languageNamer(lang), [lang]);

  if (!enabled) {
    return (
      <section className="pb-view__head" role="status">
        <h1 className="pb-view__title">{t("community.off.title", lang)}</h1>
        <p className="pb-view__sub">{t("community.off.text", lang)}</p>
      </section>
    );
  }

  return (
    <div className="pb-stack community">
      <section className="pb-view__head">
        <h1 className="pb-view__title">{t("community.title", lang)}</h1>
        <p className="pb-view__sub">{t("community.subtitle", lang)}</p>
      </section>

      {loading && !stats && <p className="pb-muted" role="status">{t("loading", lang)}</p>}

      {stats && (
        <>
          <section className="pb-card pb-card--pad" aria-label={t("community.title", lang)}>
            <ul className="community-counters">
              <li className="community-counters__main">{t("community.together", { n: stats.words_learned_week }, lang)}</li>
              <li>{t("community.sessions", { n: stats.sessions_week }, lang)}</li>
              <li>{t("community.players", { n: stats.players }, lang)}</li>
            </ul>
          </section>

          {shares.length > 0 && (
            <section className="pb-card pb-card--pad" aria-labelledby="community-langs">
              <h2 className="pb-card__title" id="community-langs">{t("community.languages.title", lang)}</h2>
              <p className="pb-muted pb-small">{t("community.languages.hint", lang)}</p>
              <ul className="community-langs">
                {shares.map((s) => (
                  <li key={s.lang} className="community-langs__row">
                    <span>{nameOf(s.lang)}</span>
                    <progress className="community-bar" value={s.pct} max={100} aria-label={nameOf(s.lang)} />
                    <span className="pb-muted pb-small">{t("community.share", { pct: s.pct }, lang)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section className="pb-card pb-card--pad" aria-labelledby="community-gallery">
        <h2 className="pb-card__title" id="community-gallery">{t("community.gallery.title", lang)}</h2>
        <div className="community-order" role="group" aria-label={t("community.gallery.order", lang)}>
          {ORDERS.map((o) => (
            <button
              key={o} type="button" className={`pb-btn${order === o ? " pb-btn--primary" : ""}`}
              aria-pressed={order === o} onClick={() => setOrder(o)}
            >
              {t(`community.gallery.${o}`, lang)}
            </button>
          ))}
          <span className="pb-muted pb-small">{t("community.gallery.orderHint", lang)}</span>
        </div>
        {cards.length === 0 ? (
          <div className="pb-empty">
            <p className="pb-eyebrow">{t("community.gallery.empty.title", lang)}</p>
            <p className="pb-muted">{t("community.gallery.empty.text", lang)}</p>
          </div>
        ) : (
          <ul className="community-gallery">
            {cards.map((c) => (
              <PlayerCard key={c.display_name} card={c} lang={lang} languageName={nameOf} milestoneTitle={(id) => achievementTitles[id] ?? id} />
            ))}
          </ul>
        )}
      </section>

      <section className="pb-card pb-card--pad community-privacy" aria-labelledby="community-privacy">
        <h2 className="pb-card__title" id="community-privacy">{t("community.privacy.title", lang)}</h2>
        <p>{t("community.privacy.text", lang)}</p>
        <button type="button" className="pb-btn" onClick={onOpenSettings}>{t("community.privacy.button", lang)}</button>
      </section>
    </div>
  );
}
