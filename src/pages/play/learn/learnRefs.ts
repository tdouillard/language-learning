import type { LanguageBundle, Localized } from "../../../content/types";

/* Lookups the Learn step needs from the loaded course bundles. Pure. */

export interface LessonRef {
  /** 1-based position on the course path; 0 when the lesson is unknown. */
  n: number;
  title: Localized | undefined;
  /** The unit's "can do" goal, when the unit declares one. */
  goal?: Localized;
}

export function lessonRef(target: LanguageBundle, lessonId: string | null): LessonRef {
  const all = target.curriculum.units.flatMap((u) => u.lessons.map((lesson) => ({ lesson, goal: u.goal })));
  const i = all.findIndex((x) => x.lesson.id === lessonId);
  return { n: i + 1, title: all[i]?.lesson.title, goal: all[i]?.goal };
}

/** The learner's own-language lemma for the same concept ("apple"), or "" when the source course lacks it. */
export const meaningOf = (source: LanguageBundle, conceptId: string): string =>
  source.lexicon.find((l) => l.concept === conceptId)?.lemma ?? "";
