/* Loads everything the Progress page shows and hands it over already derived. The view never fetches. */
import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { createContentLoader, type ContentLoader } from "../../content/loader";
import type { Achievement, Concept, LanguageBundle, Localized } from "../../content/types";
import { GAMES } from "../../games/registry";
import { lessonPath, lessonsOf } from "../../session/plan";
import type { Course, SessionRow, TestResultRow } from "../../services/schemas";
import {
  keys, useAchievements, useActiveCourse, useCourses, useData, useGameResults, useSessions, useTestResults,
} from "../../state";
import {
  achievementViews, buildStats, gameStats, lessonViews, overview, vocabulary,
  type AchievementView, type GameStat, type LessonView, type Overview, type VocabRow,
} from "./derive";

export interface CourseTab { courseId: string; target: string; source: string; name: Localized | undefined }

export interface CourseView {
  courseId: string;
  lang: string;
  overview: Overview;
  games: GameStat[];
  sessions: SessionRow[];
  lessons: LessonView[];
  vocab: VocabRow[];
}

export interface ProgressData {
  loading: boolean;
  error: string | null;
  tabs: CourseTab[];
  selectedId: string | null;
  select: (courseId: string) => void;
  achievements: AchievementView[];
  course: CourseView | null;
}

interface Content {
  concepts: Concept[];
  achievements: Achievement[];
  names: Record<string, Localized>;
  bundles: Record<string, LanguageBundle>;
}

const defaultLoader = createContentLoader();

function useContent(loader: ContentLoader, targets: string[]): { content: Content | null; error: string | null } {
  const [content, setContent] = useState<Content | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = targets.join(",");
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const [index, concepts, achievements] = await Promise.all([loader.index(), loader.concepts(), loader.achievements()]);
        const codes = key ? key.split(",") : [];
        const loaded = await Promise.all(codes.map(async (c) => [c, await loader.language(c)] as const));
        if (live) setContent({ concepts, achievements, names: Object.fromEntries(index.languages.map((l) => [l.code, l.name])), bundles: Object.fromEntries(loaded) });
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => { live = false; };
  }, [loader, key]);
  return { content, error };
}

export function useProgressData(loader: ContentLoader = defaultLoader, now: () => Date = () => new Date()): ProgressData {
  const { repo, userId } = useData();
  const { courses, isLoading: coursesLoading } = useCourses();
  const { courseId: activeId } = useActiveCourse();
  const [picked, setPicked] = useState<string | null>(null);
  const selectedId = courses.some((c) => c.id === picked) ? picked : (activeId ?? courses[0]?.id ?? null);

  const targets = useMemo(() => [...new Set(courses.map((c) => c.target_lang))].sort(), [courses]);
  const { content, error } = useContent(loader, targets);

  const stateQueries = useQueries({
    queries: courses.map((c) => ({ queryKey: keys.itemStates(userId, c.id), queryFn: () => repo.loadItemStates(c.id) })),
  });
  const { sessions: allSessions, isLoading: sessionsLoading } = useSessions(null);
  const { gameResults, isLoading: resultsLoading } = useGameResults();
  const { achievements: rows, isLoading: achLoading } = useAchievements();
  const { results: tests } = useTestResults(selectedId);

  const statesLoading = stateQueries.some((q) => q.isLoading);
  const statesKey = stateQueries.map((q) => q.dataUpdatedAt).join(",");

  return useMemo(() => {
    const tabs: CourseTab[] = courses.map((c: Course) => ({ courseId: c.id, target: c.target_lang, source: c.source_lang, name: content?.names[c.target_lang] }));
    const loading = coursesLoading || sessionsLoading || resultsLoading || achLoading || statesLoading || (content === null && error === null);
    const base = { loading, error, tabs, selectedId, select: setPicked };
    if (!content) return { ...base, achievements: [], course: null };

    const today = now();
    const perCourse = courses.map((c, i) => ({
      course: c, states: stateQueries[i]?.data ?? [], sessions: allSessions.filter((s) => s.course_id === c.id),
    }));
    const stats = buildStats(perCourse.map((p) => ({ lang: p.course.target_lang, courseId: p.course.id, states: p.states, sessions: p.sessions })), gameResults, today);
    const achievements = achievementViews(content.achievements, rows, stats);

    const sel = perCourse.find((p) => p.course.id === selectedId);
    const bundle = sel ? content.bundles[sel.course.target_lang] : undefined;
    if (!sel || !bundle) return { ...base, achievements, course: null };
    const path = lessonPath(lessonsOf(bundle, content.concepts), Object.fromEntries(sel.states.map((s) => [s.item_id, s])));
    const course: CourseView = {
      courseId: sel.course.id, lang: sel.course.target_lang,
      overview: overview(sel.states, sel.sessions, tests as TestResultRow[], today),
      games: gameStats(GAMES, gameResults, new Set(sel.sessions.map((s) => s.id))),
      sessions: [...sel.sessions].sort((a, b) => b.started_at.localeCompare(a.started_at)),
      lessons: lessonViews(path),
      vocab: vocabulary(bundle, content.concepts, sel.states, path),
    };
    return { ...base, achievements, course };
    // stateQueries is a fresh array each render: statesKey tracks its data instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, content, error, selectedId, allSessions, gameResults, rows, tests, statesKey, coursesLoading, sessionsLoading, resultsLoading, achLoading, statesLoading]);
}
