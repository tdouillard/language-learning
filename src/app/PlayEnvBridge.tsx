import { useMemo, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGameMeta } from "../games/registry";
import { PlayEnvProvider, type PlayEnv } from "../pages/play/env";
import {
  useActiveCourse, useCourses, useData, useFlags, useGameResults, useSaveSession, useSettings, useTestResults,
} from "../state";
import { createDataSessionStore } from "./sessionStore";
import { computeWeakness } from "./weakness";

import config from "./app.config.json";

const SESSION_LENGTH_GAMES = config.gamesPerSession;

/* Gives the Play page its course, store, prefs, admin flags and weakness, all from the data layer. */
export function PlayEnvBridge({ children }: { children: ReactNode }) {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const { course, courseId } = useActiveCourse();
  const { courses } = useCourses();
  const { settings } = useSettings();
  const { flags } = useFlags();
  const { saveSession } = useSaveSession();
  const { results: tests } = useTestResults(courseId);
  const { gameResults } = useGameResults();

  const coursesRef = useRef(courses);
  coursesRef.current = courses;
  const store = useMemo(
    () => createDataSessionStore({ repo, qc, userId, courses: () => coursesRef.current, save: saveSession }),
    [repo, qc, userId, saveSession],
  );

  const weakness = useMemo(() => computeWeakness(tests, gameResults, (id) => getGameMeta(id)?.skills), [tests, gameResults]);

  const value = useMemo<PlayEnv>(
    () => ({
      course: course ? { target: course.target_lang, source: course.source_lang } : undefined,
      store,
      prefs: {
        mode: settings.gameMode, preferredMechanics: settings.preferredMechanics, preferredSkills: settings.preferredSkills,
        disabledThemes: settings.disabledThemes, disabledGames: settings.disabledGames,
      },
      admin: {
        disabledThemes: Object.keys(flags.themes).filter((k) => flags.themes[k] === false),
        disabledGames: Object.keys(flags.games).filter((k) => flags.games[k] === false),
      },
      gameCount: SESSION_LENGTH_GAMES[settings.sessionLength],
      weakness,
      reducedMotion: settings.reducedMotion || undefined,
      userKey: userId,
    }),
    [course, store, settings, flags, weakness, userId],
  );
  return <PlayEnvProvider value={value}>{children}</PlayEnvProvider>;
}
