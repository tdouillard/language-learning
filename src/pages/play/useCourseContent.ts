import { useEffect, useMemo, useState } from "react";
import { createContentLoader } from "../../content/loader";
import type { Concept, LanguageBundle } from "../../content/types";
import type { UiLang } from "../../i18n";
import type { CardState } from "../../learning/types";
import { freePlayGames, lessonPath, lessonsOf } from "../../session/plan";
import type { PathStep } from "../../session/plan";
import type { PlanInput } from "../../session/plan";
import type { Course, SessionPrefs, SessionStore } from "../../session/types";
import type { GameMeta } from "../../games/types";
import type { AdminFlags, GamePrefs } from "../../learning/recommender";

const loader = createContentLoader();

export interface CourseContent {
  course: Course | null;
  target: LanguageBundle | null;
  source: LanguageBundle | null;
  concepts: Concept[];
  error: string | null;
  loading: boolean;
}

const EMPTY: CourseContent = { course: null, target: null, source: null, concepts: [], error: null, loading: true };

/** Loads built content for the course; without a course, learns the first language that is not the UI language. */
export function useCourseContent(course: Course | undefined, uiLang: UiLang): CourseContent {
  const [state, setState] = useState<CourseContent>(EMPTY);
  const key = course ? `${course.target}-${course.source}` : `auto-${uiLang}`;
  useEffect(() => {
    let live = true;
    setState(EMPTY);
    void (async () => {
      try {
        let c = course;
        if (!c) {
          const codes = (await loader.index()).languages.map((l) => l.code);
          const source = codes.includes(uiLang) ? uiLang : "en";
          const target = codes.find((x) => x !== source);
          if (!target) throw new Error("no-language");
          c = { target, source };
        }
        const [concepts, target, source] = await Promise.all([loader.concepts(), loader.language(c.target), loader.language(c.source)]);
        if (live) setState({ course: c, target, source, concepts, error: null, loading: false });
      } catch (e) {
        if (live) setState({ ...EMPTY, loading: false, error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures the course identity
  }, [key]);
  return state;
}

export interface PlayHome { states: Record<string, CardState>; path: PathStep[]; free: GameMeta[] }

/** Card states plus everything the home screen derives from them (lesson path, free-play grid). */
export function usePlayHome(
  content: CourseContent, store: SessionStore, game: GamePrefs, admin: AdminFlags | undefined, version: number,
): PlayHome | null {
  const [states, setStates] = useState<Record<string, CardState> | null>(null);
  useEffect(() => {
    if (!content.course) return;
    let live = true;
    void store.loadStates(content.course).then((s) => live && setStates(s));
    return () => { live = false; };
  }, [content.course, store, version]);

  return useMemo(() => {
    if (!states || !content.target || !content.source) return null;
    const prefs: SessionPrefs = { game, admin };
    const input: PlanInput = { target: content.target, source: content.source, concepts: content.concepts, states, prefs, now: new Date(), seed: 1 };
    return { states, path: lessonPath(lessonsOf(content.target, content.concepts), states), free: freePlayGames(input) };
  }, [states, content, game, admin]);
}
