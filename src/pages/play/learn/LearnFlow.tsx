import { useEffect, useMemo, useState } from "react";
import { createAudioPlayer } from "../../../games/engine/audio";
import type { LanguageBundle } from "../../../content/types";
import type { UiLang } from "../../../i18n";
import type { LearnItem } from "../../../learning/learn";
import type { ItemResult } from "../../../learning/types";
import type { LearnOutcome } from "../../../session/types";
import { localized } from "../Home";
import { tr } from "../tr";
import { LearnCheck } from "./LearnCheck";
import { DialogueView } from "./LearnDialogue";
import { LearnStart, RuleView, WordView, declaredArticles } from "./LearnViews";
import { meaningOf } from "./learnRefs";
import type { LessonRef } from "./learnRefs";
import "./learn.css";

interface Props {
  lang: UiLang;
  lesson: LessonRef;
  items: LearnItem[];
  /** The learner's own-language course, for the meaning under each word. */
  source: LanguageBundle;
  /** The course being learned: its code is the speech fallback for Listen, its articles colour the rule chips. */
  target: LanguageBundle;
  /** Reports what the learner was shown and answered; skipping reports nothing. */
  onDone: (outcome: LearnOutcome) => void;
}

/* The Learn step before a lesson's games: a start card, then word / rule / dialogue / check cards, then onDone.
   Step 0 is the start card; step k shows items[k - 1]. `reached` is the furthest step visited: every word card
   up to it was shown. Each concept check keeps only its first answer. */
export function LearnFlow({ lang, lesson, items, source, target, onDone }: Props) {
  const targetCode = target.language.code;
  const articles = useMemo(() => declaredArticles(target.language), [target.language]);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [answers, setAnswers] = useState<Record<number, ItemResult>>({});
  const player = useMemo(() => createAudioPlayer(), []);
  useEffect(() => () => player.stop(), [player]);

  const total = items.length;
  const item = step > 0 ? items[step - 1] : undefined;
  const current = Math.max(step - 1, 0);
  const title = localized(lesson.title, lang);
  const dialogue = items.find((i) => i.kind === "dialogue");
  const questions = items.filter((i) => i.kind === "check" && i.type === "comprehension").length;
  const go = (n: number) => { player.stop(); setStep(n); setReached((r) => Math.max(r, n)); };
  const finish = () => onDone({
    shown: items.slice(0, reached).flatMap((i) => (i.kind === "word" ? [i.conceptId] : [])),
    checks: Object.values(answers),
  });
  const next = () => (step >= total ? finish() : go(step + 1));
  const answer = (n: number) => (result: ItemResult) => setAnswers((prev) => (n in prev ? prev : { ...prev, [n]: result }));
  const listen = (audio: string, lemma: string) => () => void player.play({ url: audio, text: lemma, lang: targetCode });
  const speak = (text: string) => void player.play({ text, lang: targetCode });

  return (
    <section className="pb-card pb-card--pad play-card learn" aria-label={tr("play.learn.region", lang, { title })}>
      <header className="learn__top">
        <button
          type="button"
          className="pb-btn learn__back"
          aria-label={tr(step === 0 ? "play.learn.skip" : "play.learn.back", lang)}
          onClick={step === 0 ? finish : () => go(step - 1)}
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
        <LearnStart
          lang={lang} lesson={lesson} words={items.filter((i) => i.kind === "word").length}
          rules={items.filter((i) => i.kind === "rule").length}
          dialogue={dialogue ? { questions } : undefined} onStart={next}
        />
      )}
      {item?.kind === "word" && (
        <WordView
          key={step} lang={lang} card={item} meaning={meaningOf(source, item.conceptId)}
          onListen={item.audio ? listen(item.audio, item.lemma) : undefined} onNext={next}
        />
      )}
      {item?.kind === "rule" && <RuleView key={step} lang={lang} card={item} articles={articles} onNext={next} />}
      {item?.kind === "dialogue" && <DialogueView key={step} lang={lang} card={item} onListen={speak} onNext={next} />}
      {item?.kind === "check" && (
        <LearnCheck key={step} lang={lang} card={item} onNext={next} onAnswer={item.type === "comprehension" ? undefined : answer(step)} />
      )}
    </section>
  );
}
