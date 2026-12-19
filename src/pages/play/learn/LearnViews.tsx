import { t } from "../../../i18n";
import type { UiLang } from "../../../i18n";
import type { RuleCard, WordCard } from "../../../learning/learn";
import { localized } from "../Home";
import { tr } from "../tr";
import { LearnPicture } from "./LearnPicture";
import type { LessonRef } from "./learnRefs";

/* The non-check cards of the Learn step. Each one has a single primary action. */

interface StartProps { lang: UiLang; lesson: LessonRef; words: number; rules: number; onStart: () => void }

export function LearnStart({ lang, lesson, words, rules, onStart }: StartProps) {
  return (
    <div className="learn__body">
      <p className="pb-eyebrow">{tr("play.learn.lesson", lang, { n: lesson.n })}</p>
      <h2 className="pb-card__title learn__title">{localized(lesson.title, lang)}</h2>
      <p className="pb-muted">
        {tr("play.learn.summary", lang, { words: t("play.learn.words", { n: words }, lang), rules: t("play.learn.rules", { n: rules }, lang) })}
      </p>
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onStart}>
        {tr("play.learn.start", lang)}
      </button>
    </div>
  );
}

interface WordProps {
  lang: UiLang;
  card: WordCard;
  meaning: string;
  /** Undefined when the word has no recording: the Listen button is then hidden. */
  onListen?: () => void;
  onNext: () => void;
}

export function WordView({ lang, card, meaning, onListen, onNext }: WordProps) {
  return (
    <div className="learn__body">
      <p className="pb-eyebrow">{tr("play.learn.newWord", lang)}</p>
      <LearnPicture image={card.image} label={tr("play.learn.picture", lang, { word: card.lemma })} />
      <p className="learn__word">{card.display}</p>
      {meaning && <p className="pb-muted">{meaning}</p>}
      {onListen && (
        <button type="button" className="learn__listen" aria-label={tr("play.learn.listenAria", lang, { word: card.lemma })} onClick={onListen}>
          <span aria-hidden="true">🔊</span> {tr("play.learn.listen", lang)}
        </button>
      )}
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onNext}>
        {tr("play.learn.next", lang)}
      </button>
    </div>
  );
}

interface RuleProps { lang: UiLang; card: RuleCard; onNext: () => void }

export function RuleView({ lang, card, onNext }: RuleProps) {
  return (
    <div className="learn__body">
      <p className="pb-eyebrow">{tr("play.learn.newRule", lang)}</p>
      <p className="learn__rule">{localized(card.explain, lang)}</p>
      {card.examples.length > 0 && (
        <ul className="learn__chips" aria-label={tr("play.learn.examples", lang)}>
          {card.examples.map((e) => <li key={e} className="learn__chip">{e}</li>)}
        </ul>
      )}
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onNext}>
        {tr("play.learn.next", lang)}
      </button>
    </div>
  );
}
