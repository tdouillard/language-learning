import { useEffect, useRef, useState } from "react";
import type { FluencyQuestion } from "../../content/generators/fluency-bank";
import type { AudioPlayer } from "../../games/engine/audio";
import cfg from "./test.config.json";
import { useT } from "./useT";

export interface QuestionProps {
  question: FluencyQuestion;
  /** 1-based position in the test. */
  number: number;
  total: number;
  last: boolean;
  /** Language code of the course (for speech). */
  lang: string;
  audio: AudioPlayer;
  onSubmit: (choice: number) => void;
  onQuit: () => void;
}

const LISTEN_KINDS = new Set(["listen-word", "listen-spell", "listen-sentence"]);

/** One question: tap (or press 1-4) to choose, then the single primary button confirms. */
export function Question({ question: q, number, total, last, lang, audio, onSubmit, onQuit }: QuestionProps) {
  const t = useT();
  const [choice, setChoice] = useState<number | null>(null);
  const [silent, setSilent] = useState(false);
  const choiceRef = useRef(choice);
  choiceRef.current = choice;
  const listening = LISTEN_KINDS.has(q.kind);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const idx = cfg.optionKeys.indexOf(e.key);
      if (idx >= 0 && idx < q.options.length) setChoice(idx);
      else if (e.key === "Enter" && choiceRef.current !== null && !(e.target instanceof HTMLButtonElement)) onSubmit(choiceRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, onSubmit]);

  useEffect(() => () => audio.stop(), [audio, q]);

  const play = async () => {
    const source = await audio.play({ url: q.audio, text: q.speak, lang });
    setSilent(source === "none");
  };

  return (
    <section className="pb-card pb-card--pad test-question" aria-labelledby="test-q">
      <div className="test-progress">
        <progress value={number} max={total} aria-label={t("test.progress.label")} />
        <span className="pb-muted pb-small">{t("test.progress.text", { n: number, total })}</span>
      </div>
      <h2 className="pb-card__title" id="test-q">
        {t(`test.q.${q.kind}`, { word: q.word ?? "", feature: q.featureName ? t(`test.feature.${q.featureName}`) : "" })}
      </h2>
      {q.prompt && <p className="test-prompt" lang={q.kind === "meaning-to-word" ? undefined : lang}>{q.prompt}</p>}
      {listening && (
        <div className="pb-stack">
          <button type="button" className="pb-btn test-listen" onClick={() => void play()}>
            <span aria-hidden="true">▶ </span>{t("test.audio.play")}
          </button>
          {silent && <p className="pb-alert pb-alert--info" role="status">{t("test.audio.none", { text: q.speak ?? "" })}</p>}
        </div>
      )}
      <div className="test-options" role="radiogroup" aria-labelledby="test-q">
        {q.options.map((opt, i) => (
          <button
            key={opt} type="button" role="radio" aria-checked={choice === i}
            className={`pb-btn test-option${choice === i ? " test-option--on" : ""}`} onClick={() => setChoice(i)}
          >
            <span className="test-option__key" aria-hidden="true">{i + 1}</span>
            <span>{opt}</span>
            {choice === i && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
      <button
        type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block test-next"
        disabled={choice === null} onClick={() => choice !== null && onSubmit(choice)}
      >
        {t(last ? "test.finish" : "test.next")}
      </button>
      <button type="button" className="pb-btn pb-btn--ghost test-quit" onClick={onQuit}>{t("test.quit")}</button>
      <p className="pb-muted pb-small">{t("test.keys.hint")}</p>
    </section>
  );
}
