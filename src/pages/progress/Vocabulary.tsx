import { useMemo, useState } from "react";
import type { UiLang } from "../../i18n";
import { ALL_FILTER, filterVocab, type VocabFilter, type VocabRow, type VocabStatus } from "./derive";
import { makeTr } from "./text";

const STATUSES: (VocabStatus | "all")[] = ["all", "learned", "learning", "new", "locked"];
const MARK: Record<VocabStatus, string> = { learned: "✓", learning: "◐", new: "○", locked: "🔒" };

interface Props { lang: UiLang; rows: VocabRow[]; onPlay: (row: VocabRow) => void }

export function VocabularySection({ lang, rows, onPlay }: Props) {
  const tr = makeTr(lang);
  const [filter, setFilter] = useState<VocabFilter>(ALL_FILTER);
  const cefrs = useMemo(() => [...new Set(rows.map((r) => r.cefr).filter((c): c is string => c !== null))].sort(), [rows]);
  const tags = useMemo(() => [...new Set(rows.flatMap((r) => r.tags))].sort(), [rows]);
  const shown = useMemo(() => filterVocab(rows, filter), [rows, filter]);

  return (
    <section className="pb-stack" aria-label={tr("tab.vocabulary")}>
      <div className="prog-filters">
        <label className="pb-field">
          <span className="pb-label">{tr("vocab.status")}</span>
          <select className="pb-select" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value as VocabFilter["status"] })}>
            {STATUSES.map((s) => <option key={s} value={s}>{tr(`vocab.s.${s}`)}</option>)}
          </select>
        </label>
        <label className="pb-field">
          <span className="pb-label">{tr("vocab.cefr")}</span>
          <select className="pb-select" value={filter.cefr} onChange={(e) => setFilter({ ...filter, cefr: e.target.value })}>
            <option value="all">{tr("vocab.all")}</option>
            {cefrs.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="pb-field">
          <span className="pb-label">{tr("vocab.tag")}</span>
          <select className="pb-select" value={filter.tag} onChange={(e) => setFilter({ ...filter, tag: e.target.value })}>
            <option value="all">{tr("vocab.all")}</option>
            {tags.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
      </div>
      <p className="pb-muted" role="status">{tr("vocab.count", { n: shown.length, total: rows.length })}</p>
      {shown.length === 0 && <p className="pb-muted">{tr("vocab.empty")}</p>}
      <ul className="pb-list prog-list">
        {shown.map((r) => (
          <li key={r.conceptId} className={`prog-row prog-word prog-word--${r.status}`}>
            <span aria-hidden="true">{MARK[r.status]}</span>
            <span className="prog-word__lemma">
              {r.article && <span className="pb-muted">{r.article} </span>}
              <strong>{r.lemma}</strong>
            </span>
            <span className="pb-tag pb-tag--flat">{tr(`vocab.s.${r.status}`)}</span>
            {r.cefr && <span className="pb-tag pb-tag--flat">{r.cefr}</span>}
            <button
              type="button"
              className="pb-btn pb-btn--icon prog-tap"
              disabled={r.status === "locked"}
              onClick={() => onPlay(r)}
              aria-label={tr("vocab.listen", { word: r.lemma })}
            >
              <span aria-hidden="true">🔊</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
