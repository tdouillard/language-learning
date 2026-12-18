import { useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import type { UiLang } from "../i18n";
import { useSessionRunner } from "../session/useSessionRunner";
import { Home } from "./play/Home";
import { IntroCard, ResultCard, SummaryCard } from "./play/Cards";
import { GameStage } from "./play/GameStage";
import { usePlayEnv } from "./play/env";
import { tr } from "./play/tr";
import { useCourseContent, usePlayHome } from "./play/useCourseContent";
import { useAchievementSync } from "./play/useAchievementSync";
import "./play/play.css";

const prefersReducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Weakness given to skills named in `?focus=` (1 = weakest), so the planner favours them. */
const FOCUS_WEIGHT = 1;

/* Play tab: start today's session, lesson path, free play; then intro -> game -> result -> ... -> summary. */
export function Play() {
  const { lang } = useOutletContext<{ lang: UiLang }>();
  const env = usePlayEnv();
  const content = useCourseContent(env.course, lang);
  const [version, setVersion] = useState(0);
  const home = usePlayHome(content, env.store, env.prefs, env.admin, version);
  const [params] = useSearchParams();
  const focusSkills = useMemo(() => (params.get("focus") ?? "").split(",").filter(Boolean), [params]);
  const weakness = useMemo(
    () => ({ ...env.weakness, ...Object.fromEntries(focusSkills.map((s) => [s, FOCUS_WEIGHT])) }),
    [env.weakness, focusSkills],
  );
  const runner = useSessionRunner({
    course: content.course ?? { target: "", source: "" }, target: content.target, source: content.source, concepts: content.concepts,
    store: env.store, prefs: { game: env.prefs, admin: env.admin, gameCount: env.gameCount }, weakness,
  });
  const { state, game, begin } = runner;
  const reduced = env.reducedMotion ?? prefersReducedMotion();
  const backHome = () => { runner.reset(); setVersion((v) => v + 1); };

  // "Practise these now" from the fluency test lands here: start the focused session once the course is ready.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current || focusSkills.length === 0 || !content.target || state.phase !== "idle") return;
    autoStarted.current = true;
    void begin();
  }, [focusSkills, content.target, state.phase, begin]);

  // Achievements are checked once a session is saved (the summary is shown only after the save).
  const syncAchievements = useAchievementSync();
  useEffect(() => {
    if (state.phase !== "summary") return;
    syncAchievements().catch(() => { /* offline: the Progress page re-checks on its next visit */ });
  }, [state.phase, syncAchievements]);

  const head = <h1 className="pb-view__title">{tr("nav.play", lang)}</h1>;
  if (content.error) return <section>{head}<p className="pb-alert pb-alert--bad" role="alert">{tr("play.error", lang)}</p></section>;
  if (content.loading || state.phase === "loading") return <section>{head}<p className="pb-muted" role="status">{tr("play.loading", lang)}</p></section>;

  return (
    <section className="pb-stack">
      {head}
      {state.phase === "idle" && (home ? (
        <Home lang={lang} path={home.path} free={home.free} onStart={() => void runner.begin()} onFree={(id) => void runner.begin(id)} />
      ) : <p className="pb-muted" role="status">{tr("play.loading", lang)}</p>)}

      {(state.phase === "empty" || state.phase === "error") && (
        <div className="pb-stack">
          <p className="pb-alert pb-alert--info" role="status">{tr(state.phase === "empty" ? "play.empty" : "play.noItems", lang)}</p>
          <button type="button" className="pb-btn pb-btn--lg" onClick={backHome}>{tr("play.summary.home", lang)}</button>
        </div>
      )}

      {state.phase === "intro" && game && state.plan && (
        <IntroCard lang={lang} meta={game.meta} index={state.index} total={state.plan.games.length} onGo={runner.play} />
      )}
      {state.phase === "playing" && game && content.course && (
        <GameStage key={`${state.index}-${game.meta.id}`} planned={game} targetLang={content.course.target} lang={lang} reducedMotion={reduced} onResult={runner.gameDone} />
      )}
      {state.phase === "result" && game && (
        <ResultCard lang={lang} meta={game.meta} result={state.results[state.results.length - 1]} last={runner.isLast} onNext={() => void runner.next()} />
      )}
      {state.phase === "summary" && state.summary && (
        <SummaryCard lang={lang} summary={state.summary} saveFailed={runner.saveError !== null} onAgain={() => void runner.begin()} onHome={backHome} />
      )}
    </section>
  );
}

export default Play;
