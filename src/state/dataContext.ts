import { createContext, useContext } from "react";
import type { Outbox } from "../services/outbox";
import type { Repo } from "../services/repo";

export interface DataContextValue {
  repo: Repo;
  userId: string;
  outbox: Outbox;
  /** Stored choice of active course (may point at a course that no longer exists: use `useActiveCourse`). */
  activeCourseId: string | null;
  setActiveCourseId: (id: string | null) => void;
}

export const DataContext = createContext<DataContextValue | null>(null);

export function useData(): DataContextValue {
  const value = useContext(DataContext);
  if (!value) throw new Error("useData must be used inside <DataProvider>");
  return value;
}

/** Cache keys, all scoped by user so signing in as someone else never shows another account's data. */
export const keys = {
  all: (u: string) => ["learnings", u] as const,
  profile: (u: string) => ["learnings", u, "profile"] as const,
  courses: (u: string) => ["learnings", u, "courses"] as const,
  settings: (u: string) => ["learnings", u, "settings"] as const,
  flags: (u: string) => ["learnings", u, "flags"] as const,
  itemStates: (u: string, course: string) => ["learnings", u, "itemStates", course] as const,
  sessions: (u: string, course: string | null) => ["learnings", u, "sessions", course] as const,
  gameResults: (u: string) => ["learnings", u, "gameResults"] as const,
  lessons: (u: string, course: string) => ["learnings", u, "lessons", course] as const,
  achievements: (u: string) => ["learnings", u, "achievements"] as const,
  tests: (u: string, course: string) => ["learnings", u, "tests", course] as const,
  customItems: (u: string, course: string) => ["learnings", u, "customItems", course] as const,
  community: (u: string) => ["learnings", u, "community"] as const,
};
