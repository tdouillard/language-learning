import type { UiLang } from "../i18n";
import type { AddWordFn, LookupResult } from "./lookup";
import { tr } from "./strings";

interface Props {
  word: string;
  lang: string;
  ui: UiLang;
  entry: LookupResult | null;
  onAddWord: AddWordFn;
  onClose: () => void;
}

/* Detail card for one tapped word: lexicon info (if any) and the "add to my deck" action. */
export function WordSheet({ word, lang, ui, entry, onAddWord, onClose }: Props) {
  const forms = entry ? Object.entries(entry.forms) : [];
  return (
    <aside className="pb-card pb-card--pad tr__sheet" aria-live="polite">
      <h2 className="pb-card__title">
        {entry?.article ? `${entry.article} ` : ""}
        {entry?.lemma ?? word}
      </h2>
      {entry ? (
        <>
          {entry.gender ? <p className="pb-muted">{tr("gender", ui, { value: entry.gender })}</p> : null}
          {forms.length > 0 ? (
            <p className="pb-muted">{forms.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          ) : null}
        </>
      ) : (
        <p className="pb-muted">{tr("notInLexicon", ui)}</p>
      )}
      <div className="pb-btn-row">
        <button type="button" className="pb-btn pb-btn--primary" onClick={() => void onAddWord(word, lang, entry)}>
          {tr("addToDeck", ui)}
        </button>
        <button type="button" className="pb-btn pb-btn--ghost" onClick={onClose}>
          {tr("close", ui)}
        </button>
      </div>
    </aside>
  );
}
