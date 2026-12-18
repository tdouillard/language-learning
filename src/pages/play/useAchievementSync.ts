/* Saves the achievements a learner has just earned (called when a session summary appears).
 * Reads the same data the Progress page derives from, so both views agree. */
import { useCallback } from "react";
import { createContentLoader } from "../../content/loader";
import type { ContentLoader } from "../../content/loader";
import { newlyUnlocked } from "../../learning/achievements";
import { useCourses, useData } from "../../state";
import { buildStats, toDefs } from "../progress/derive";

const defaultLoader = createContentLoader();

/** Returns a function that unlocks every achievement the learner now meets; resolves with the ids it unlocked. */
export function useAchievementSync(loader: Pick<ContentLoader, "achievements"> = defaultLoader): () => Promise<string[]> {
  const { repo } = useData();
  const { courses } = useCourses();
  return useCallback(async () => {
    const [list, sessions, gameResults, rows] = await Promise.all([
      loader.achievements(), repo.listSessions(), repo.listGameResults(), repo.listAchievements(),
    ]);
    const perCourse = await Promise.all(courses.map(async (c) => ({
      lang: c.target_lang,
      courseId: c.id,
      states: await repo.loadItemStates(c.id),
      sessions: sessions.filter((s) => s.course_id === c.id),
    })));
    const stats = buildStats(perCourse, gameResults, new Date());
    const ids = newlyUnlocked(toDefs(list), stats, rows.map((r) => r.achievement_id));
    for (const id of ids) await repo.unlockAchievement(id, null);
    return ids;
  }, [repo, courses, loader]);
}
