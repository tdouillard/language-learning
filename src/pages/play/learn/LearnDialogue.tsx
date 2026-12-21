import { useState } from "react";
import type { DialogueLine } from "../../../content/types";
import type { UiLang } from "../../../i18n";
import type { DialogueCard } from "../../../learning/learn";
import { localized } from "../Home";
import { tr } from "../tr";

/* A short conversation as a chat: one row per line, speakers alternate sides by their cast order.
   Each line has Listen (speech) and a translation toggle; the translation is hidden until asked for. */

interface Props {
  lang: UiLang;
  card: DialogueCard;
  /** Speaks one line in the target language (TTS). */
  onListen: (text: string) => void;
  onNext: () => void;
}

/** Speaker ids are free strings ("waiter", "you"): labelled from play.learn.cast.<id>; an id without a key shows capitalised. */
export function speakerLabel(who: string, lang: UiLang): string {
  const key = `play.learn.cast.${who}`;
  const label = tr(key, lang);
  return label === key ? who.charAt(0).toUpperCase() + who.slice(1) : label;
}

/* Sides by cast order: the first speaker starts, the next one ends, and so on. */
const SIDES = ["start", "end"] as const;
const sideOf = (cast: readonly string[], who: string): (typeof SIDES)[number] => SIDES[Math.max(cast.indexOf(who), 0) % SIDES.length]!;

interface LineProps { lang: UiLang; line: DialogueLine; index: number; side: (typeof SIDES)[number]; onListen: (text: string) => void }

function DialogueLine({ lang, line, index, side, onListen }: LineProps) {
  const [open, setOpen] = useState(false);
  const translationId = `dlg-tr-${index}`;
  return (
    <li className={`dlg__line dlg__line--${side}`}>
      <span className="dlg__who pb-small">{speakerLabel(line.who, lang)}</span>
      <p className="dlg__text">{line.text}</p>
      <div className="dlg__actions">
        <button
          type="button" className="dlg__btn" aria-label={tr("play.learn.listenLine", lang, { n: index + 1 })}
          onClick={() => onListen(line.text)}
        >
          <span aria-hidden="true">🔊</span> {tr("play.learn.listen", lang)}
        </button>
        <button
          type="button" className="dlg__btn" aria-expanded={open} aria-controls={translationId}
          onClick={() => setOpen((v) => !v)}
        >
          {tr("play.learn.showTranslation", lang)}
        </button>
      </div>
      {open && <p id={translationId} className="dlg__translation pb-muted">{localized(line.translation, lang)}</p>}
    </li>
  );
}

export function DialogueView({ lang, card, onListen, onNext }: Props) {
  const title = localized(card.title, lang);
  return (
    <div className="learn__body learn__dialogue">
      <p className="pb-eyebrow">{tr("play.learn.newDialogue", lang)}</p>
      <h2 className="pb-card__title learn__title">{title}</h2>
      <ol className="dlg" aria-label={title}>
        {card.lines.map((line, i) => (
          <DialogueLine
            key={i} lang={lang} line={line} index={i} onListen={onListen}
            side={sideOf(card.cast, line.who)}
          />
        ))}
      </ol>
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onNext}>
        {tr("play.learn.next", lang)}
      </button>
    </div>
  );
}
