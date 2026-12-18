import type { ReactNode } from "react";
import type { FluencyBank } from "../../content/generators/fluency-bank";
import type { FluencyResult, FocusEntry } from "../../learning/fluency";
import { featureName } from "./summary";
import { useT } from "./useT";

interface ResultProps {
  bank: FluencyBank;
  result: FluencyResult;
  /** Overall score of the previous test, if any. */
  previous: number | null;
  saveFailed: boolean;
  onRetrySave: () => void;
  onPractise: () => void;
  onAgain: () => void;
  /** Extra card shown between the scores and the focus list (e.g. the placement offer). */
  offer?: ReactNode;
}

function FocusItem({ entry }: { entry: FocusEntry }) {
  const t = useT();
  const name = entry.kind === "skill" ? t(`test.skill.${entry.key}`) : t(`test.feature.${featureName(entry.key)}`);
  const why = entry.kind === "skill" ? t(`test.why.skill.${entry.key}`) : t("test.why.feature", { name });
  return (
    <li className="test-focus__item">
      <strong>{name}</strong> <span className="pb-tag pb-tag--flat">{t("test.score.of", { score: entry.score })}</span>
      <p className="pb-muted">{why}</p>
    </li>
  );
}

/** Score per skill (bar + number), CEFR estimate, and the top weak spots with one button to practise them. */
export function Result({ bank, result, previous, saveFailed, onRetrySave, onPractise, onAgain, offer }: ResultProps) {
  const t = useT();
  const change = previous === null ? null : result.overall - previous;
  const noted = bank.thin.length > 0 || bank.degraded.length > 0;
  return (
    <div className="pb-stack test-result">
      <section className="pb-card pb-card--pad" aria-labelledby="test-res">
        <h2 className="pb-card__title" id="test-res">{t("test.result.title")}</h2>
        <p className="test-cefr">
          <span className="pb-tag test-cefr__tag">{result.cefr}</span> {t("test.result.cefr", { cefr: result.cefr, score: result.overall })}
        </p>
        {change !== null && <p className="pb-muted">{t(change === 0 ? "test.history.same" : change > 0 ? "test.history.up" : "test.history.down", { n: Math.abs(change) })}</p>}
        <ul className="test-bars">
          {bank.skills.map((s) => {
            const score = result.scores[s];
            return (
              <li key={s} className="test-bars__row">
                <span id={`bar-${s}`}>{t(`test.skill.${s}`)}</span>
                {score === null || score === undefined ? (
                  <span className="pb-muted">{t("test.result.untested")}</span>
                ) : (
                  <>
                    <progress className="test-bar" value={score} max={100} aria-labelledby={`bar-${s}`} />
                    <span className="test-bars__num">{t("test.score.of", { score })}</span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {noted && <p className="pb-alert pb-alert--info" role="status">{t("test.result.degraded")}</p>}
        {saveFailed && (
          <div className="pb-alert pb-alert--bad" role="alert">
            <p>{t("test.result.saveFailed")}</p>
            <button type="button" className="pb-btn" onClick={onRetrySave}>{t("test.result.retrySave")}</button>
          </div>
        )}
      </section>

      {offer}

      <section className="pb-card pb-card--pad" aria-labelledby="test-focus">
        <h2 className="pb-card__title" id="test-focus">{t("test.focus.title")}</h2>
        <ol className="test-focus">{result.focus.map((f) => <FocusItem key={`${f.kind}:${f.key}`} entry={f} />)}</ol>
        <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block test-cta" onClick={onPractise}>
          {t("test.focus.practise")}
        </button>
        <button type="button" className="pb-btn pb-btn--ghost" onClick={onAgain}>{t("test.result.back")}</button>
      </section>
    </div>
  );
}
