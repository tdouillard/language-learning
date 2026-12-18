import { t, type UiLang } from "../../i18n";
import type { Card } from "./order";

interface PlayerCardProps {
  card: Card;
  lang: UiLang;
  languageName: (code: string) => string;
  /** Achievement id to its readable title, when the content has one. */
  milestoneTitle: (id: string) => string;
}

/** A friendly card: name, languages and recent milestones. Deliberately no counts or scores of the player. */
export function PlayerCard({ card, lang, languageName, milestoneTitle }: PlayerCardProps) {
  const initial = Array.from(card.display_name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <li className="pb-card pb-card--pad community-card">
      <div className="community-card__head">
        <span className="community-card__avatar" aria-hidden="true">{initial}</span>
        <h3 className="pb-card__title">{card.display_name}</h3>
      </div>
      <div className="community-card__tags">
        {card.languages.map((code) => <span key={code} className="pb-tag pb-tag--flat">{languageName(code)}</span>)}
      </div>
      <p className="pb-eyebrow">{t("community.gallery.milestones", lang)}</p>
      {card.recent_achievements.length === 0 ? (
        <p className="pb-muted pb-small">{t("community.gallery.noMilestones", lang)}</p>
      ) : (
        <ul className="community-card__list">
          {card.recent_achievements.map((id) => <li key={id}>{milestoneTitle(id)}</li>)}
        </ul>
      )}
    </li>
  );
}
