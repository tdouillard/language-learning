/* Hooks for learning data: cards, sessions, lessons, achievements, tests, custom words, community. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { persistSession, type SessionSave } from "../services/outbox";
import type { LessonProgress, NewCustomItem, NewTestResult, SessionRecord, NewGameResult } from "../services/schemas";
import { newId } from "../services/ids";
import { keys, useData } from "./dataContext";

const NO_COURSE = "";

export function useItemStates(courseId: string | null) {
  const { repo, userId } = useData();
  const query = useQuery({
    queryKey: keys.itemStates(userId, courseId ?? NO_COURSE),
    queryFn: () => repo.loadItemStates(courseId as string),
    enabled: courseId !== null,
  });
  return { itemStates: query.data ?? [], isLoading: query.isLoading };
}

export function useSessions(courseId: string | null = null) {
  const { repo, userId } = useData();
  const query = useQuery({ queryKey: keys.sessions(userId, courseId), queryFn: () => repo.listSessions(courseId ?? undefined) });
  return { sessions: query.data ?? [], isLoading: query.isLoading };
}

export function useGameResults() {
  const { repo, userId } = useData();
  const query = useQuery({ queryKey: keys.gameResults(userId), queryFn: () => repo.listGameResults() });
  return { gameResults: query.data ?? [], isLoading: query.isLoading };
}

export interface FinishedSession {
  courseId: string;
  mode: SessionRecord["mode"];
  startedAt: Date;
  xp: number;
  games: NewGameResult[];
  /** Cards touched during the session (already scheduled by the learning core). */
  itemStates: SessionSave["itemStates"];
}

/** Builds the record with fresh ids (also what a retry re-sends). */
export function buildSessionSave(s: FinishedSession, endedAt: Date = new Date()): SessionSave {
  return {
    record: {
      id: newId(), course_id: s.courseId, mode: s.mode, xp: s.xp,
      started_at: s.startedAt.toISOString(), ended_at: endedAt.toISOString(),
      games: s.games.map((g) => ({ ...g, id: newId() })),
    },
    itemStates: s.itemStates,
  };
}

/** Saves a finished session: queued first, sent right away, retried later when offline. Resolves with `synced`. */
export function useSaveSession() {
  const { repo, outbox, userId } = useData();
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (s: FinishedSession) => persistSession(repo, outbox, buildSessionSave(s)),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.all(userId) }),
  });
  return { saveSession: mutation.mutateAsync, isSaving: mutation.isPending };
}

export function useLessonProgress(courseId: string | null) {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const key = keys.lessons(userId, courseId ?? NO_COURSE);
  const query = useQuery({ queryKey: key, queryFn: () => repo.listLessonProgress(courseId as string), enabled: courseId !== null });
  const save = useMutation({
    mutationFn: (row: Omit<LessonProgress, "course_id">) => repo.upsertLessonProgress(courseId as string, row),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return { lessons: query.data ?? [], isLoading: query.isLoading, saveLesson: save.mutateAsync };
}

export function useAchievements() {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: keys.achievements(userId), queryFn: () => repo.listAchievements() });
  const unlock = useMutation({
    mutationFn: (v: { achievementId: string; courseId: string | null }) => repo.unlockAchievement(v.achievementId, v.courseId),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.achievements(userId) }),
  });
  return {
    achievements: query.data ?? [],
    isLoading: query.isLoading,
    /** Resolves true when it was newly unlocked (show the toast), false when it already was. */
    unlock: (achievementId: string, courseId: string | null = null) => unlock.mutateAsync({ achievementId, courseId }),
  };
}

export function useTestResults(courseId: string | null) {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const key = keys.tests(userId, courseId ?? NO_COURSE);
  const query = useQuery({ queryKey: key, queryFn: () => repo.listTestResults(courseId as string), enabled: courseId !== null });
  const insert = useMutation({
    mutationFn: (input: NewTestResult) => repo.insertTestResult(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return { results: query.data ?? [], isLoading: query.isLoading, addResult: insert.mutateAsync };
}

export function useCustomItems(courseId: string | null) {
  const { repo, userId } = useData();
  const qc = useQueryClient();
  const key = keys.customItems(userId, courseId ?? NO_COURSE);
  const query = useQuery({ queryKey: key, queryFn: () => repo.listCustomItems(courseId as string), enabled: courseId !== null });
  const add = useMutation({
    mutationFn: (input: NewCustomItem) => repo.addCustomItem(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return { customItems: query.data ?? [], isLoading: query.isLoading, addCustomItem: add.mutateAsync };
}

export function useCommunityStats(enabled = true) {
  const { repo, userId } = useData();
  const query = useQuery({ queryKey: keys.community(userId), queryFn: () => repo.communityStats(), enabled });
  return { stats: query.data ?? null, isLoading: query.isLoading, error: query.error };
}
