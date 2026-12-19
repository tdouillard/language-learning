import { useEffect, useMemo, useState } from "react";
import { createAudioPlayer } from "../../../games/engine/audio";
import type { LanguageBundle } from "../../../content/types";
import type { UiLang } from "../../../i18n";
import type { LearnItem } from "../../../learning/learn";
import { localized } from "../Home";
import { tr } from "../tr";
import { LearnCheck } from "./LearnCheck";
import { LearnStart, RuleView, WordView } from "./LearnViews";
import { meaningOf } from "./learnRefs";
import type { LessonRef } from "./learnRefs";
import "./learn.css";

interface Props {
  lang: UiLang;
  lesson: LessonRef;
  items: LearnItem[];
  /** The learner's own-language course, for the meaning under each word. */
  source: LanguageBundle;
  /** Language code of the course being learned (speech fallback for Listen). */
  targetCode: string;
  onDone: () => void;
}

/* The Learn step before a lesson's games: a start card, then word / rule / check cards, then onDone.
   Step 0 is the start card; step k shows items[k - 1]. */
export function LearnFlow({ lang, lesson, items, source, targetCode, onDone }: Props) {
  const [step, setStep] = useState(0);
  const player = useMemo(() => createAudioPlayer(), []);
  useEffect(() => () => player.stop(), [player]);

  const total = items.length;
  const item = step > 0 ? items[step - 1] : undefined;
  const current = Math.max(step - 1, 0);
  const title = localized(lesson.title, lang);
  const go = (n: number) => { player.stop(); setStep(n); };
  const next = () => (step >= total ? onDone() : go(step + 1));
  const listen = (audio: string, lemma: string) => () => void player.play({ url: audio, text: lemma, lang: targetCode });

  return (
    <section className="pb-card pb-card--pad play-card learn" aria-label={tr("play.learn.region", lang, { title })}>
      <header className="learn__top">
        <button
          type="button"
          className="pb-btn learn__back"
          aria-label={tr(step === 0 ? "play.learn.skip" : "play.learn.back", lang)}
          onClick={step === 0 ? onDone : () => go(step - 1)}
        >
          {step === 0 ? tr("play.learn.skip", lang) : "←"}
        </button>
        <ol className="learn__dots" aria-hidden="true">
          {items.map((_, i) => (
            <li key={i} className={i < current ? "learn__dot is-done" : i === current ? "learn__dot is-cur" : "learn__dot"} />
          ))}
        </ol>
        {step > 0 && <span className="pb-small learn__count">{tr("play.learn.progress", lang, { n: step, total })}</span>}
      </header>

      {step === 0 && (
        <LearnStart lang={lang} lesson={lesson} words={items.filter((i) => i.kind === "word").length} rules={items.filter((i) => i.kind === "rule").length} onStart={next} />
      )}
      {item?.kind === "word" && (
        <WordView
          key={step} lang={lang} card={item} meaning={meaningOf(source, item.conceptId)}
          onListen={item.audio ? listen(item.audio, item.lemma) : undefined} onNext={next}
        />
      )}
      {item?.kind === "rule" && <RuleView key={step} lang={lang} card={item} onNext={next} />}
      {item?.kind === "check" && <LearnCheck key={step} lang={lang} card={item} onNext={next} />}
    </section>
  );
}
