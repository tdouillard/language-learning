import type { UiLang } from "../../i18n";
import type { GameMeta, GameResult } from "../../games/types";
import type { SessionSummary } from "../../session/types";
import { HowtoArt } from "./howto/HowtoArt";
import { tr } from "./tr";

const PCT = 100;
const pct = (x: number) => Math.round(x * PCT);

interface IntroProps { lang: UiLang; meta: GameMeta; index: number; total: number; reducedMotion?: boolean; onGo: () => void }

/** First play of a game only: a short illustration of the item shape, one sentence, a muted note, and a single "Let's go" button. */
export function IntroCard({ lang, meta, index, total, reducedMotion, onGo }: IntroProps) {
  return (
    <section className="pb-card pb-card--pad play-card" aria-labelledby="play-intro">
      <p className="pb-eyebrow">{tr("play.intro.step", lang, { n: index + 1, total })}</p>
      <h2 className="pb-card__title" id="play-intro">{tr(meta.titleKey, lang)}</h2>
      <HowtoArt shape={meta.itemShape} still={reducedMotion} />
      <p>{tr(`games.${meta.id}.howto`, lang)}</p>
      <p className="pb-muted pb-small">{tr("play.intro.known", lang)}</p>
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onGo}>{tr("play.intro.go", lang)}</button>
    </section>
  );
}

interface ResultProps { lang: UiLang; meta: GameMeta; result: GameResult; last: boolean; onNext: () => void }

export function ResultCard({ lang, meta, result, last, onNext }: ResultProps) {
  const right = result.itemResults.filter((i) => i.correct).length;
  return (
    <section className="pb-card pb-card--pad play-card" aria-labelledby="play-result">
      <h2 className="pb-card__title" id="play-result">{tr(meta.titleKey, lang)}</h2>
      <div className="pb-stats">
        <div className="pb-stat"><span className="pb-stat__val">{result.score}</span><span className="pb-stat__cap">{tr("play.result.score", lang)}</span></div>
        <div className="pb-stat"><span className="pb-stat__val">{right}/{result.itemResults.length}</span><span className="pb-stat__cap">{tr("play.result.correct", lang)}</span></div>
      </div>
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" onClick={onNext}>
        {tr(last ? "play.result.finish" : "play.result.next", lang)}
      </button>
    </section>
  );
}

interface SummaryProps { lang: UiLang; summary: SessionSummary; saveFailed: boolean; onAgain: () => void; onHome: () => void }

export function SummaryCard({ lang, summary, saveFailed, onAgain, onHome }: SummaryProps) {
  return (
    <section className="pb-card pb-card--pad play-card" aria-labelledby="play-summary">
      <h2 className="pb-card__title" id="play-summary">{tr("play.summary.title", lang)}</h2>
      <div className="pb-stats">
        <div className="pb-stat"><span className="pb-stat__val">+{summary.xp}</span><span className="pb-stat__cap">{tr("play.summary.xp", lang)}</span></div>
        <div className="pb-stat"><span className="pb-stat__val">{summary.newWords}</span><span className="pb-stat__cap">{tr("play.summary.newWords", lang)}</span></div>
        <div className="pb-stat"><span className="pb-stat__val">{pct(summary.accuracy)}%</span><span className="pb-stat__cap">{tr("play.summary.accuracy", lang)}</span></div>
      </div>
      {saveFailed && <p className="pb-alert pb-alert--warn" role="alert">{tr("play.summary.saveFailed", lang)}</p>}
      <div className="pb-btn-row">
        <button type="button" className="pb-btn pb-btn--primary pb-btn--lg" onClick={onAgain}>{tr("play.summary.again", lang)}</button>
        <button type="button" className="pb-btn pb-btn--lg" onClick={onHome}>{tr("play.summary.home", lang)}</button>
      </div>
    </section>
  );
}
