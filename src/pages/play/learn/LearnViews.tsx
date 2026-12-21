import { t } from "../../../i18n";
import type { UiLang } from "../../../i18n";
import type { Language } from "../../../content/types";
import type { RuleCard, WordCard } from "../../../learning/learn";
import { localized } from "../Home";
import { tr } from "../tr";
import { LearnPicture } from "./LearnPicture";
import type { LessonRef } from "./learnRefs";

/* The non-check cards of the Learn step. Each one has a single primary action. */

interface StartProps {
  lang: UiLang;
  lesson: LessonRef;
  words: number;
  rules: number;
  /** A dialogue lesson's Learn step: its summary names the questions instead of words and rules. */
  dialogue?: { questions: number };
  onStart: () => void;
}

export function LearnStart({ lang, lesson, words, rules, dialogue, onStart }: StartProps) {
  const summary = dialogue
    ? dialogue.questions > 0
      ? tr("play.learn.dialogueSummary", lang, { questions: t("play.learn.questions", { n: dialogue.questions }, lang) })
      : tr("play.learn.dialogueRead", lang)
    : tr("play.learn.summary", lang, { words: t("play.learn.words", { n: words }, lang), rules: t("play.learn.rules", { n: rules }, lang) });
  return (
    <div className="learn__body">
      <p className="pb-eyebrow">{tr("play.learn.lesson", lang, { n: lesson.n })}</p>
      <h2 className="pb-card__title learn__title">{localized(lesson.title, lang)}</h2>
      {lesson.goal && <p className="learn__goal">{tr("play.goal", lang, { goal: localized(lesson.goal, lang) })}</p>}
      <p className="pb-muted">{summary}</p>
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

/* Border cue per article position: a colour AND a border style, so the cue still works without colour.
   Four positions cover the usual case (de/het, der/die/das); later positions wrap around. */
const ARTICLE_STYLES = [
  { cls: "learn__chip--art0", border: "solid" },
  { cls: "learn__chip--art1", border: "dashed" },
  { cls: "learn__chip--art2", border: "dotted" },
  { cls: "learn__chip--art3", border: "double" },
] as const;
const styleAt = (i: number) => ARTICLE_STYLES[i % ARTICLE_STYLES.length];
const LEGEND_SEP = " · ";

/** The language's declared definite articles in a stable order (the position picks the chip style).
 *  A case table contributes its citation form (nominative, or the first form), as in app/articles.ts. */
export function declaredArticles(language: Language): string[] {
  const out = new Set<string>();
  for (const cell of Object.values(language.articles.definite ?? {})) {
    const form = typeof cell === "string" ? cell : cell ? (cell.nom ?? Object.values(cell).find((v) => typeof v === "string")) : null;
    if (typeof form === "string") out.add(form);
  }
  return [...out];
}

/** Position of a chip's leading article in `articles` (case-insensitive), or -1 when the chip starts with no article. */
export function articleIndex(chip: string, articles: readonly string[]): number {
  const first = (chip.split(" ")[0] ?? "").toLowerCase();
  return articles.findIndex((a) => a.toLowerCase() === first);
}

const chipClass = (i: number): string => (i < 0 ? "learn__chip" : `learn__chip learn__chip--art ${styleAt(i).cls}`);

/** Only a rule of this skill is about articles; its examples are the nouns the learner must learn with their article. */
const ARTICLE_SKILL = "gender";

interface RuleProps {
  lang: UiLang;
  card: RuleCard;
  /** The target language's declared articles (see declaredArticles). Used by gender rules only; other rules stay neutral. */
  articles?: readonly string[];
  onNext: () => void;
}

export function RuleView({ lang, card, articles = [], onNext }: RuleProps) {
  const chipArticles = card.skill === ARTICLE_SKILL ? articles : [];
  const marks = card.examples.map((e) => articleIndex(e, chipArticles));
  const shown = [...new Set(marks.filter((i) => i >= 0))];
  const legend = shown
    .map((i) => tr("play.learn.articleItem", lang, { style: tr(`play.learn.borders.${styleAt(i).border}`, lang), article: chipArticles[i] ?? "" }))
    .join(LEGEND_SEP);
  return (
    <div className="learn__body">
      <p className="pb-eyebrow">{tr("play.learn.newRule", lang)}</p>
      <p className="learn__rule">{localized(card.explain, lang)}</p>
      {card.examples.length > 0 && (
        <>
          <ul className="learn__chips" aria-label={tr("play.learn.examples", lang)}>
            {card.examples.map((e, k) => <li key={e} className={chipClass(marks[k] ?? -1)}>{e}</li>)}
          </ul>
          {shown.length > 0 && <p className="learn__legend pb-small">{tr("play.learn.articleLegend", lang, { items: legend })}</p>}
        </>
      )}
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onNext}>
        {tr("play.learn.next", lang)}
      </button>
    </div>
  );
}
