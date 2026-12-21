import { useRef, useState } from "react";
import { itemId } from "../../../content/generators/context";
import type { UiLang } from "../../../i18n";
import type { LearnCheckCard } from "../../../learning/learn";
import type { ItemResult } from "../../../learning/types";
import { localized } from "../Home";
import { tr } from "../tr";
import { LearnPicture } from "./LearnPicture";

/* One quick question per lesson. A wrong answer is shown and explained, never punished: this step teaches.
   The first answer of a concept check is reported once, as an item result on the card's concept (same id format
   as the games). Dialogue comprehension questions report nothing: they belong to no concept. */

interface Props { lang: UiLang; card: LearnCheckCard; onNext: () => void; onAnswer?: (result: ItemResult) => void }

function questionOf(card: LearnCheckCard, lang: UiLang): { question: string; answer: string } {
  if (card.type === "comprehension") return { question: localized(card.prompt, lang), answer: card.options[card.answer] ?? "" };
  if (card.type === "article") {
    return { question: tr("play.learn.checkArticle", lang, { lemma: card.lemma }), answer: `${card.options[card.answer]} ${card.lemma}` };
  }
  return { question: tr("play.learn.checkPicture", lang), answer: card.options[card.answer] ?? "" };
}

export function LearnCheck({ lang, card, onNext, onAnswer }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const shownAt = useRef(performance.now());
  const answered = picked !== null;
  const correct = picked === card.answer;
  const { question, answer } = questionOf(card, lang);
  const feedback = !answered ? "" : tr(correct ? "play.learn.correct" : "play.learn.wrong", lang, { answer });

  const choose = (i: number) => {
    if (answered) return;
    setPicked(i);
    if (card.type !== "comprehension") {
      onAnswer?.({ itemId: itemId(card.conceptId, `learn-${card.type}`), correct: i === card.answer, ms: performance.now() - shownAt.current });
    }
  };
  const optionClass = (i: number) =>
    ["learn__opt", answered && i === card.answer ? "is-ok" : "", answered && i === picked && i !== card.answer ? "is-bad" : ""]
      .filter(Boolean)
      .join(" ");

  return (
    <div className="learn__body">
      <p className="pb-eyebrow">{tr("play.learn.check", lang)}</p>
      {card.type === "picture" && <LearnPicture image={card.image} label={tr("play.learn.pictureQuiz", lang)} />}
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
