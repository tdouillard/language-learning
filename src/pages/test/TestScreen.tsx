import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { createContext } from "../../content/generators";
import { buildFluencyBank } from "../../content/generators/fluency-bank";
import type { FluencyQuestion } from "../../content/generators/fluency-bank";
import { createAudioPlayer } from "../../games/engine/audio";
import { computeResult } from "../../learning/fluency";
import type { FluencyResult } from "../../learning/fluency";
import { seededRng } from "../../learning/rng";
import type { Course } from "../../services/schemas";
import { useSettings, useTestResults } from "../../state";
import type { CourseContent } from "../play/useCourseContent";
import { advance, answeredCount, plannedTotal, questionById, startRun, submit } from "./flow";
import type { TestRun } from "./flow";
import { PlacementOffer } from "./PlacementCard";
import { Question } from "./Question";
import { Result } from "./Result";
import { Start } from "./Start";
import { clearRun, loadRun, saveRun } from "./storage";
import { focusRoute, historyRows } from "./summary";
import cfg from "./test.config.json";
import { useT } from "./useT";
import "./test.css";

type Phase =
  | { name: "start" }
  | { name: "question"; run: TestRun; question: FluencyQuestion }
  | { name: "result"; result: FluencyResult; previous: number | null; saved: boolean };

interface Props { content: CourseContent; course: Course }

/** Start -> questions (staircase) -> result. A quit test is stored per course and can be resumed. */
export function TestScreen({ content, course }: Props) {
  const t = useT();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const { results, addResult } = useTestResults(course.id);
  const [phase, setPhase] = useState<Phase>({ name: "start" });
  const [resumable, setResumable] = useState(() => loadRun(course.id) !== null);
  const resultsRef = useRef(results);
  resultsRef.current = results;

  const bank = useMemo(() => {
    if (!content.target || !content.source) return null;
    return buildFluencyBank(createContext(content.target, content.source, content.concepts, seededRng(cfg.bankSeed)));
  }, [content]);

  const audio = useMemo(() => createAudioPlayer(), []);
  useEffect(() => { audio.setEnabled(settings.audioOn); audio.setVolume(settings.audioVolume); }, [audio, settings.audioOn, settings.audioVolume]);

  const save = useCallback(async (result: FluencyResult): Promise<boolean> => {
    const scores = Object.fromEntries(Object.entries(result.scores).filter((e): e is [string, number] => e[1] !== null));
    try {
      await addResult({ course_id: course.id, scores, cefr: result.cefr, focus: result.focus });
      return true;
    } catch {
      return false;
    }
  }, [addResult, course.id]);

  const finish = useCallback(async (run: TestRun) => {
    if (!bank) return;
    const result = computeResult(run.fluency);
    clearRun(course.id);
    setResumable(false);
    const prev = historyRows(resultsRef.current)[0];
    setPhase({ name: "result", result, previous: prev?.overall ?? null, saved: true });
    const ok = await save(result);
    setPhase((p) => (p.name === "result" ? { ...p, saved: ok } : p));
  }, [bank, course.id, save]);

  const show = useCallback((run: TestRun) => {
    if (!bank) return;
    const next = advance(bank, run);
    if (!next.question) { void finish(next.run); return; }
    saveRun(course.id, next.run);
    setPhase({ name: "question", run: next.run, question: next.question });
  }, [bank, course.id, finish]);

  const begin = () => {
    if (!bank) return;
    clearRun(course.id);
    show(startRun(bank, Math.floor(Math.random() * cfg.seedRange)));
  };

  const resume = () => {
    const run = bank ? loadRun(course.id) : null;
    if (!bank || !run) return begin();
    const q = questionById(bank, run.currentId);
    if (q) setPhase({ name: "question", run, question: q });
    else show(run);
  };

  const onSubmit = useCallback((choice: number) => {
    if (phase.name === "question") show(submit(phase.run, phase.question, choice));
  }, [phase, show]);

  const quit = () => { audio.stop(); setPhase({ name: "start" }); setResumable(true); };

  if (content.loading) return <p className="pb-muted" role="status">{t("test.loading")}</p>;
  if (content.error || !bank) return <p className="pb-alert pb-alert--bad" role="alert">{t("test.error")}</p>;

  if (phase.name === "question") {
    return (
      <Question
        key={phase.question.id} question={phase.question} number={answeredCount(phase.run) + 1} total={plannedTotal(bank)}
        last={answeredCount(phase.run) + 1 >= plannedTotal(bank)} lang={bank.lang} audio={audio} onSubmit={onSubmit} onQuit={quit}
      />
    );
  }
  if (phase.name === "result") {
    return (
      <Result
        bank={bank} result={phase.result} previous={phase.previous} saveFailed={!phase.saved}
        onRetrySave={() => void save(phase.result).then((ok) => setPhase((p) => (p.name === "result" ? { ...p, saved: ok } : p)))}
        offer={phase.previous === null && phase.saved ? <PlacementOffer course={course} content={content} cefr={phase.result.cefr} /> : undefined}
        onPractise={() => navigate(focusRoute(phase.result.focus))} onAgain={() => setPhase({ name: "start" })}
      />
    );
  }
  return <Start bank={bank} canResume={resumable} history={historyRows(results)} onStart={begin} onResume={resume} />;
}
