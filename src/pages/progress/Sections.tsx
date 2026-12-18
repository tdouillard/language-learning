import type { UiLang } from "../../i18n";
import type { SessionRow } from "../../services/schemas";
import type { AchievementView, GameStat, LessonView, Overview } from "./derive";
import { fmtDate, loc, makeTr, pct } from "./text";

interface LangProps { lang: UiLang }

export function OverviewSection({ lang, data }: LangProps & { data: Overview }) {
  const tr = makeTr(lang);
  const cells: [string, string | number][] = [
    ["words", data.wordsLearned], ["sessions", data.sessions], ["minutes", data.minutes],
    ["streak", data.streak], ["cefr", data.cefr ?? tr("overview.noTest")],
  ];
  return (
    <section className="pb-stats" aria-label={tr("tab.overview")}>
      {cells.map(([key, value]) => (
        <div key={key} className="pb-stat">
          <span className="pb-stat__val">{value}</span>
          <span className="pb-stat__cap">{tr(`overview.${key}`)}</span>
        </div>
      ))}
    </section>
  );
}

export function AchievementsSection({ lang, items }: LangProps & { items: AchievementView[] }) {
  const tr = makeTr(lang);
  const done = items.filter((a) => a.unlocked).length;
  return (
    <section aria-label={tr("tab.achievements")} className="pb-stack">
      <p className="pb-muted">{tr("achievements.count", { done, total: items.length })}</p>
      <ul className="prog-grid">
        {items.map((a) => (
          <li key={a.id} className={`pb-card pb-card--pad prog-ach ${a.unlocked ? "prog-ach--on" : "prog-ach--off"}`}>
            <span className="prog-ach__icon" aria-hidden="true">{a.unlocked ? a.icon : "🔒"}</span>
            <strong>{loc(a.def.title, lang) || a.id}</strong>
            <span className="pb-tag pb-tag--flat">{tr(a.unlocked ? "achievements.unlocked" : "achievements.locked")}</span>
            <span className="pb-small pb-muted">
              {a.unlocked && a.unlockedAt
                ? tr("achievements.on", { date: fmtDate(a.unlockedAt, lang) })
                : loc(a.def.hint ?? a.def.description, lang)}
            </span>
            {!a.unlocked && a.target > 0 && (
              <progress className="prog-bar" max={a.target} value={a.value} aria-label={tr("achievements.progress", { value: a.value, target: a.target })} />
            )}
            {!a.unlocked && a.target > 0 && <span className="pb-xs pb-muted">{a.value} / {a.target}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GamesSection({ lang, items }: LangProps & { items: GameStat[] }) {
  const tr = makeTr(lang);
  return (
    <section aria-label={tr("tab.games")}>
      <ul className="prog-grid">
        {items.map((g) => {
          const played = g.plays > 0;
          return (
            <li key={g.meta.id} className={`pb-card pb-card--pad prog-game ${played ? "" : "prog-game--off"}`}>
              <strong>{tr(g.meta.titleKey)}</strong>
              {played ? (
                <dl className="prog-dl">
                  <div><dt>{tr("game.plays")}</dt><dd>{g.plays}</dd></div>
                  <div><dt>{tr("game.best")}</dt><dd>{g.bestScore}</dd></div>
                  <div><dt>{tr("game.accuracy")}</dt><dd>{pct(g.accuracy)}%</dd></div>
                </dl>
              ) : (
                <span className="pb-tag pb-tag--flat"><span aria-hidden="true">🔒 </span>{tr("game.locked")}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SessionsSection({ lang, items }: LangProps & { items: SessionRow[] }) {
  const tr = makeTr(lang);
  if (items.length === 0) return <p className="pb-muted">{tr("sessions.empty")}</p>;
  return (
    <ul className="pb-list prog-list" aria-label={tr("tab.sessions")}>
      {items.map((s) => {
        const minutes = s.ended_at ? Math.max(1, Math.round((Date.parse(s.ended_at) - Date.parse(s.started_at)) / 60_000)) : null;
        return (
          <li key={s.id} className="prog-row">
            <span>{fmtDate(s.started_at, lang)}</span>
            <span className="pb-tag pb-tag--flat">{tr(`sessions.mode.${s.mode}`)}</span>
            <span className="pb-muted">{tr("sessions.xp", { xp: s.xp })}</span>
            {minutes !== null && <span className="pb-muted">{tr("sessions.min", { n: minutes })}</span>}
          </li>
        );
      })}
    </ul>
  );
}

const MARK: Record<LessonView["status"], string> = { done: "✓", current: "●", open: "○", locked: "🔒" };

export function LessonsSection({ lang, items }: LangProps & { items: LessonView[] }) {
  const tr = makeTr(lang);
  return (
    <ol className="prog-path" aria-label={tr("tab.lessons")}>
      {items.map((l) => (
        <li key={l.id} className={`prog-row prog-step prog-step--${l.status}`} aria-current={l.status === "current" ? "step" : undefined}>
          <span aria-hidden="true">{MARK[l.status]}</span>
          <span className="prog-step__name">{loc(l.title, lang) || l.id}</span>
          <span className="pb-tag pb-tag--flat">{tr(`lessons.${l.status}`)}</span>
          <span className="pb-muted pb-small">{tr("lessons.mastery", { pct: pct(l.mastery) })}</span>
        </li>
      ))}
    </ol>
  );
}
