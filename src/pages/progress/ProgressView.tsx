/* Presentational: everything comes in through `data`. Tested with plain objects. */
import { useState } from "react";
import { Link } from "react-router";
import type { UiLang } from "../../i18n";
import type { ProgressData } from "./useProgressData";
import type { VocabRow } from "./derive";
import { AchievementsSection, GamesSection, LessonsSection, OverviewSection, SessionsSection } from "./Sections";
import { VocabularySection } from "./Vocabulary";
import { loc, makeTr } from "./text";
import "./progress.css";

export const SECTIONS = ["overview", "achievements", "games", "sessions", "lessons", "vocabulary"] as const;
export type Section = (typeof SECTIONS)[number];

interface Props { data: ProgressData; lang: UiLang; onPlayWord: (lang: string, row: VocabRow) => void; playHref?: string }

export function ProgressView({ data, lang, onPlayWord, playHref = "/play" }: Props) {
  const tr = makeTr(lang);
  const [section, setSection] = useState<Section>("overview");

  if (data.loading) return <p className="pb-muted" role="status">{tr("loading")}</p>;
  if (data.error) return <p className="pb-alert pb-alert--bad" role="alert">{tr("error")}</p>;
  if (data.tabs.length === 0) {
    return (
      <div className="pb-card pb-card--pad pb-stack">
        <p>{tr("noCourse")}</p>
        <Link className="pb-btn pb-btn--primary prog-tap" to={playHref}>{tr("play")}</Link>
      </div>
    );
  }
  const course = data.course;
  return (
    <div className="pb-stack prog">
      <div className="pb-seg prog-seg" role="group" aria-label={tr("courses")}>
        {data.tabs.map((c) => (
          <button key={c.courseId} type="button" aria-pressed={c.courseId === data.selectedId} onClick={() => data.select(c.courseId)}>
            {loc(c.name, lang) || c.target.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="pb-seg prog-seg prog-seg--sections" role="group" aria-label={tr("sections")}>
        {SECTIONS.map((s) => (
          <button key={s} type="button" aria-pressed={s === section} onClick={() => setSection(s)}>{tr(`tab.${s}`)}</button>
        ))}
      </div>
      {section === "achievements" && <AchievementsSection lang={lang} items={data.achievements} />}
      {section !== "achievements" && !course && <p className="pb-muted">{tr("noContent")}</p>}
      {course && section === "overview" && <OverviewSection lang={lang} data={course.overview} />}
      {course && section === "games" && <GamesSection lang={lang} items={course.games} />}
      {course && section === "sessions" && <SessionsSection lang={lang} items={course.sessions} />}
      {course && section === "lessons" && <LessonsSection lang={lang} items={course.lessons} />}
      {course && section === "vocabulary" && <VocabularySection lang={lang} rows={course.vocab} onPlay={(r) => onPlayWord(course.lang, r)} />}
      <Link className="pb-btn pb-btn--primary pb-btn--block prog-tap" to={playHref}>{tr("play")}</Link>
    </div>
  );
}
