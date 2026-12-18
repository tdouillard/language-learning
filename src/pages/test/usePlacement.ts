import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { LanguageBundle, Concept } from "../../content/types";
import { lessonsBelowLevel, masteredStates } from "../../learning/placement";
import type { PlacementLesson } from "../../learning/placement";
import type { CardState } from "../../learning/types";
import { lessonsOf } from "../../session/plan";
import type { Course } from "../../services/schemas";
import { keys, useData, useItemStates } from "../../state";

export interface Placement {
  /** Lessons below the measured level with words still to master. */
  lessons: PlacementLesson[];
  wordCount: number;
  apply: () => Promise<void>;
}

/** Offer for "skip what you already know": derived from the course content, the measured CEFR and the saved item states. */
export function usePlacement(course: Course, target: LanguageBundle | null, concepts: readonly Concept[], cefr: string): Placement {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const { itemStates } = useItemStates(course.id);
  const states = useMemo(
    () => Object.fromEntries(itemStates.map((s): [string, CardState] => [s.item_id, s])),
    [itemStates],
  );
  const lessons = useMemo(() => {
    if (!target) return [];
    const cefrOf = Object.fromEntries(concepts.map((c) => [c.id, c.cefr as string]));
    return lessonsBelowLevel(lessonsOf(target, concepts), cefrOf, cefr, states);
  }, [target, concepts, cefr, states]);
  const wordIds = useMemo(() => [...new Set(lessons.flatMap((l) => l.conceptIds))], [lessons]);

  const apply = useCallback(async () => {
    const now = new Date();
    const next = masteredStates(wordIds, states, now);
    await repo.upsertItemStates(course.id, Object.entries(next).map(([item_id, s]) => ({ ...s, item_id, course_id: course.id })));
    for (const l of lessons) await repo.upsertLessonProgress(course.id, { lesson_id: l.id, mastery: 1, completed_at: now.toISOString() });
    await qc.invalidateQueries({ queryKey: keys.all(userId) });
  }, [wordIds, states, repo, course.id, lessons, qc, userId]);

  return { lessons, wordCount: wordIds.length, apply };
}
