import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { definiteArticle } from "../app/articles";
import { newCardState } from "../learning/fsrs";
import { useUiLang } from "../i18n";
import { keys, useActiveCourse, useCustomItems, useData } from "../state";
import { lexiconLookup, type AddWordFn } from "../translator/lookup";
import { useCourseContent } from "./play/useCourseContent";
import { TranslatorView } from "./Translator";

/* The translator wired to the active course: defaults from the course, lookup in its lexicon, "add to my deck". */
export function TranslatorPage() {
  const lang = useUiLang();
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const { course, courseId } = useActiveCourse();
  const play = useMemo(() => (course ? { target: course.target_lang, source: course.source_lang } : undefined), [course]);
  const content = useCourseContent(play, lang);
  const { addCustomItem } = useCustomItems(courseId);

  const lookup = useMemo(() => {
    const bundle = content.target;
    if (!bundle) return () => null;
    const find = lexiconLookup(bundle.lexicon, definiteArticle(bundle.language));
    return (word: string, code: string) => (code === bundle.language.code ? find(word, code) : null);
  }, [content.target]);

  /* A word in the lexicon becomes a new card of its concept; any other word is kept as a custom item. */
  const onAddWord = useCallback<AddWordFn>(
    async (word, _code, entry) => {
      if (!courseId) return;
      if (entry) {
        // Never reset a card the learner already has.
        const known = await repo.loadItemStates(courseId);
        if (!known.some((s) => s.item_id === entry.concept)) {
          await repo.upsertItemStates(courseId, [{ ...newCardState(), item_id: entry.concept, course_id: courseId }]);
          await qc.invalidateQueries({ queryKey: keys.itemStates(userId, courseId) });
        }
      } else {
        await addCustomItem({ course_id: courseId, lemma: word });
      }
    },
    [courseId, repo, qc, userId, addCustomItem],
  );

  return (
    <TranslatorView
      key={courseId ?? "none"}
      lang={lang}
      defaultSource={course?.source_lang}
      defaultTarget={course?.target_lang}
      lookup={lookup}
      onAddWord={onAddWord}
    />
  );
}
