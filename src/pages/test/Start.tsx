import type { FluencyBank } from "../../content/generators/fluency-bank";
import { plannedTotal } from "./flow";
import type { HistoryRow } from "./summary";
import cfg from "./test.config.json";
import { useT } from "./useT";

export function History({ rows }: { rows: HistoryRow[] }) {
  const t = useT();
  if (rows.length === 0) return <p className="pb-muted">{t("test.history.empty")}</p>;
  return (
    <ul className="test-history">
      {rows.map((r) => (
        <li key={r.id} className="test-history__row">
          <time dateTime={r.takenAt}>{new Date(r.takenAt).toLocaleDateString()}</time>
          <span className="pb-tag">{r.cefr}</span>
          <span>{t("test.history.score", { score: r.overall })}</span>
          <span className="pb-muted pb-small">
            {r.delta === null ? t("test.history.first") : r.delta === 0 ? t("test.history.same") : t(r.delta > 0 ? "test.history.up" : "test.history.down", { n: Math.abs(r.delta) })}
          </span>
        </li>
      ))}
    </ul>
  );
}

interface StartProps {
  bank: FluencyBank | null;
  canResume: boolean;
  history: HistoryRow[];
  onStart: () => void;
  onResume: () => void;
}

/** Explains the test, then offers one big button (Resume when a quit test exists, Start otherwise). */
export function Start({ bank, canResume, history, onStart, onResume }: StartProps) {
  const t = useT();
  const ready = !!bank && bank.skills.length > 0;
  return (
    <div className="pb-stack test-start">
      <section className="pb-card pb-card--pad">
        <h2 className="pb-card__title">{t("test.start.title")}</h2>
        <p>{t("test.start.explain", { min: cfg.minutesLow, max: cfg.minutesHigh })}</p>
        <ul>
          <li>{t("test.start.adaptive")}</li>
          <li>{t("test.start.quit")}</li>
          {bank && ready && <li>{t("test.start.count", { n: plannedTotal(bank), skills: bank.skills.map((s) => t(`test.skill.${s}`)).join(", ") })}</li>}
        </ul>
        {bank && ready && (bank.thin.length > 0 || bank.degraded.length > 0) && (
          <p className="pb-alert pb-alert--info" role="status">{t("test.start.degraded")}</p>
        )}
        {!ready && <p className="pb-alert pb-alert--info" role="status">{t("test.start.empty")}</p>}
        {ready && (
          <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block test-cta" onClick={canResume ? onResume : onStart}>
            {t(canResume ? "test.resume" : "test.start.go")}
          </button>
        )}
        {ready && canResume && (
          <button type="button" className="pb-btn pb-btn--ghost" onClick={onStart}>{t("test.restart")}</button>
        )}
      </section>
      <section className="pb-card pb-card--pad" aria-labelledby="test-hist">
        <h2 className="pb-card__title" id="test-hist">{t("test.history.title")}</h2>
        <History rows={history} />
      </section>
    </div>
  );
}
