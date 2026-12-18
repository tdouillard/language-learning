/* Core hooks: profile, courses, active course, settings, flags. */
import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FlagMeta } from "../services/repo";
import type { Course, NewCourse, Profile, ProfileInput } from "../services/schemas";
import {
  DEFAULT_FLAGS, DEFAULT_PREFS, isEnabled, parsePrefs, type FeatureKey, type FlagKey, type FlagValue, type Flags, type Prefs,
} from "../services/settings";
import { pickActiveCourse } from "./activeCourse";
import { keys, useData } from "./dataContext";

export function useProfile() {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: keys.profile(userId), queryFn: () => repo.getProfile() });
  const update = useMutation({
    mutationFn: (input: ProfileInput) => repo.upsertProfile(input),
    onSuccess: (profile: Profile) => {
      qc.setQueryData(keys.profile(userId), profile);
      void qc.invalidateQueries({ queryKey: keys.community(userId) });
    },
  });
  return { profile: query.data ?? null, isLoading: query.isLoading, update: update.mutateAsync };
}

export function useCourses() {
  const { repo, userId, setActiveCourseId } = useData();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: keys.courses(userId), queryFn: () => repo.listCourses() });
  const refresh = () => qc.invalidateQueries({ queryKey: keys.courses(userId) });
  const add = useMutation({
    mutationFn: (input: NewCourse) => repo.addCourse(input),
    onSuccess: async (course: Course) => {
      await refresh();
      setActiveCourseId(course.id); // a newly added language becomes the one being played
    },
  });
  const archive = useMutation({ mutationFn: (id: string) => repo.archiveCourse(id), onSuccess: refresh });
  const data = query.data;
  const all = useMemo(() => data ?? [], [data]);
  const courses = useMemo(() => all.filter((c) => c.active), [all]);
  return {
    /** Active courses, oldest first. */
    courses,
    /** Including archived ones. */
    allCourses: all,
    isLoading: query.isLoading,
    addCourse: add.mutateAsync,
    archiveCourse: archive.mutateAsync,
  };
}

export function useActiveCourse() {
  const { activeCourseId, setActiveCourseId } = useData();
  const { courses, isLoading } = useCourses();
  const course = useMemo(() => pickActiveCourse(courses, activeCourseId), [courses, activeCourseId]);
  return { course, courseId: course?.id ?? null, isLoading, setCourseId: setActiveCourseId };
}

export function useSettings() {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const key = keys.settings(userId);
  const query = useQuery({ queryKey: key, queryFn: () => repo.getSettings() });
  const current = query.data ?? DEFAULT_PREFS;

  const save = useMutation({
    mutationFn: (next: Prefs) => repo.saveSettings(next),
    // Optimistic: the UI changes at once, and goes back if the save fails.
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Prefs>(key);
      qc.setQueryData(key, next);
      return { previous };
    },
    onError: (_e, _next, ctx) => qc.setQueryData(key, ctx?.previous ?? DEFAULT_PREFS),
  });

  /** Applies a partial change on top of the latest cached prefs (so quick successive changes do not overwrite each other). */
  const update = useCallback(
    (patch: Partial<Prefs>) => save.mutateAsync(parsePrefs({ ...(qc.getQueryData<Prefs>(key) ?? DEFAULT_PREFS), ...patch })),
    [save, qc, key],
  );
  return { settings: current, isLoading: query.isLoading, update, isSaving: save.isPending };
}

export function useFlags() {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const key = keys.flags(userId);
  // Refetched on window focus (react-query default) so an admin change shows up without a realtime channel.
  const query = useQuery({ queryKey: key, queryFn: () => repo.getFlags() });
  const flags: Flags = query.data ?? DEFAULT_FLAGS;
  // Who changed what, and when. Cosmetic: a failure just leaves it empty.
  const metaKey = [...key, "meta"] as const;
  const metaQuery = useQuery({ queryKey: metaKey, queryFn: () => repo.getFlagMeta() });

  const set = useMutation({
    mutationFn: ({ key: k, value }: { key: FlagKey; value: FlagValue<FlagKey> }) => repo.setFlag(k, value as never),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return {
    flags,
    flagMeta: metaQuery.data ?? ({} as FlagMeta),
    userId,
    isLoading: query.isLoading,
    /** Admin only; the database refuses anyone else. */
    setFlag: <K extends FlagKey>(k: K, value: FlagValue<K>) => set.mutateAsync({ key: k, value }),
    featureEnabled: (f: FeatureKey) => flags.features[f],
    themeEnabled: (id: string) => isEnabled(flags.themes, id),
    gameEnabled: (id: string) => isEnabled(flags.games, id),
    languageEnabled: (code: string) => isEnabled(flags.languages, code),
  };
}
