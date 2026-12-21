import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import type { UiLang } from "../i18n";
import { useSessionRunner } from "../session/useSessionRunner";
import type { LearnOutcome } from "../session/types";
import { Home } from "./play/Home";
import { IntroCard, ResultCard, SummaryCard } from "./play/Cards";

import { usePlayEnv } from "./play/env";
import { tr } from "./play/tr";
import { useCourseContent, usePlayHome } from "./play/useCourseContent";
import { useAchievementSync } from "./play/useAchievementSync";
import { hasSeenIntro, markIntroSeen } from "./play/introSeen";
import { hasSeenLearn, markLearnSeen } from "./play/learnSeen";
import { LearnFlow } from "./play/learn/LearnFlow";
import { lessonRef } from "./play/learn/learnRefs";
import "./play/play.css";
import "./play/intro.css";

/* The game stage pulls in Pixi (~170 KB gzip): load it only when a game actually starts, not for the Play home. */
const GameStage = lazy(() => import("./play/GameStage").then((m) => ({ default: m.GameStage })));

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
  // Per signed-in user: which lessons' Learn steps were seen, and which game "how to play" cards were.
  const userKey = env.userKey ?? "local";
  const runner = useSessionRunner({
    course: content.course ?? { target: "", source: "" }, target: content.target, source: content.source, concepts: content.concepts,
    store: env.store, prefs: { game: env.prefs, admin: env.admin, gameCount: env.gameCount }, weakness,
    learnSeen: (lessonId) => hasSeenLearn(userKey, lessonId), lang,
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

  // The "how to play" card shows on the first play of each game only (per user); later plays go straight in.
  const introGameId = state.phase === "intro" && game ? game.meta.id : null;
  const showIntro = introGameId !== null && !hasSeenIntro(userKey, introGameId);
  const { play } = runner;
  useEffect(() => {
    if (introGameId !== null && !showIntro) play();
  }, [introGameId, showIntro, play]);
  const startGame = () => { if (introGameId) markIntroSeen(userKey, introGameId); play(); };

  // The Learn step is shown once per lesson; finishing (or skipping) it marks the lesson seen.
  const finishLearn = (outcome: LearnOutcome) => {
    if (state.plan?.lessonId) markLearnSeen(userKey, state.plan.lessonId);
    runner.learnDone(outcome);
  };

  // One persistent polite live region announces what each result / summary card shows (cards alone mount silently).
  const last = state.results[state.results.length - 1];
  const announce =
    state.phase === "result" && game && last
      ? tr("play.announce.result", lang, { title: tr(game.meta.titleKey, lang), score: last.score, right: last.itemResults.filter((i) => i.correct).length, total: last.itemResults.length })
      : state.phase === "summary" && state.summary
        ? tr("play.announce.summary", lang, { xp: state.summary.xp, newWords: state.summary.newWords, accuracy: Math.round(state.summary.accuracy * 100) })
        : "";

  const head = <h1 className="pb-view__title">{tr("nav.play", lang)}</h1>;
  if (content.error) return <section>{head}<p className="pb-alert pb-alert--bad" role="alert">{tr("play.error", lang)}</p></section>;
  if (content.loading || state.phase === "loading") return <section>{head}<p className="pb-muted" role="status">{tr("play.loading", lang)}</p></section>;

  return (
    <section className="pb-stack">
      {head}
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
      {state.phase === "idle" && (home ? (
        <Home lang={lang} path={home.path} free={home.free} onStart={() => void runner.begin()} onFree={(id) => void runner.begin(id)} />
      ) : <p className="pb-muted" role="status">{tr("play.loading", lang)}</p>)}

      {(state.phase === "empty" || state.phase === "error") && (
        <div className="pb-stack">
          <p className="pb-alert pb-alert--info" role="status">{tr(state.phase === "empty" ? "play.empty" : "play.noItems", lang)}</p>
          <button type="button" className="pb-btn pb-btn--lg" onClick={backHome}>{tr("play.summary.home", lang)}</button>
        </div>
      )}

      {state.phase === "learn" && state.plan?.learn && content.target && content.source && (
        <LearnFlow
          lang={lang} lesson={lessonRef(content.target, state.plan.lessonId)} items={state.plan.learn}
          source={content.source} target={content.target} onDone={finishLearn}
        />
      )}
      {showIntro && game && state.plan && (
        <IntroCard lang={lang} meta={game.meta} index={state.index} total={state.plan.games.length} reducedMotion={reduced} onGo={startGame} />
      )}
      {state.phase === "playing" && game && content.course && (
        <Suspense fallback={<p className="pb-muted" role="status">{tr("play.loading", lang)}</p>}>
          <GameStage key={`${state.index}-${game.meta.id}`} planned={game} targetLang={content.course.target} lang={lang} reducedMotion={reduced} onResult={runner.gameDone} />
        </Suspense>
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
