import { useState } from "react";
import type { UiLang } from "../../../i18n";
import type { CheckCard } from "../../../learning/learn";
import { tr } from "../tr";
import { LearnPicture } from "./LearnPicture";

/* One quick question per lesson. A wrong answer is shown and explained, never punished: this step teaches. */

interface Props { lang: UiLang; card: CheckCard; onNext: () => void }

export function LearnCheck({ lang, card, onNext }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const correct = picked === card.answer;
  const isArticle = card.type === "article";
  const answer = isArticle ? `${card.options[card.answer]} ${card.lemma}` : card.options[card.answer];
  const question = isArticle ? tr("play.learn.checkArticle", lang, { lemma: card.lemma }) : tr("play.learn.checkPicture", lang);
  const feedback = !answered ? "" : tr(correct ? "play.learn.correct" : "play.learn.wrong", lang, { answer });

  const choose = (i: number) => { if (!answered) setPicked(i); };
  const optionClass = (i: number) =>
    ["learn__opt", answered && i === card.answer ? "is-ok" : "", answered && i === picked && i !== card.answer ? "is-bad" : ""]
      .filter(Boolean)
      .join(" ");

  return (
    <div className="learn__body">
      <p className="pb-eyebrow">{tr("play.learn.check", lang)}</p>
      {!isArticle && <LearnPicture image={card.image} label={tr("play.learn.pictureQuiz", lang)} />}
      <p className="learn__question">{question}</p>
      <div className="learn__opts" role="group" aria-label={question}>
        {card.options.map((opt, i) => (
          <button key={opt} type="button" className={optionClass(i)} aria-disabled={answered || undefined} onClick={() => choose(i)}>
            {opt}
            {answered && i === card.answer && " ✓"}
            {answered && i === picked && i !== card.answer && " ✗"}
          </button>
        ))}
      </div>
      <p className="learn__fb" role="status">{feedback}</p>
      {answered && (
        <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onNext}>
          {tr("play.learn.continue", lang)}
        </button>
      )}
    </div>
  );
}
