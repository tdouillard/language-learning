import type { CardState } from "../learning/types";
import { courseKey } from "./types";
import type { Course, SessionRecord, SessionStore } from "./types";

/** In-memory SessionStore for tests and the dev playground (nothing survives a reload). */
export function createMemoryStore(initial: Record<string, CardState> = {}): SessionStore & {
  records: SessionRecord[];
  states: Record<string, Record<string, CardState>>;
} {
  const states: Record<string, Record<string, CardState>> = {};
  const records: SessionRecord[] = [];
  const recent: Record<string, string[]> = {};
  return {
    records,
    states,
    async loadStates(course: Course) {
      return { ...(states[courseKey(course)] ?? initial) };
    },
    async loadRecentGames(course: Course) {
      return [...(recent[courseKey(course)] ?? [])];
    },
    async saveSession(course: Course, record: SessionRecord) {
      const key = courseKey(course);
      states[key] = { ...(states[key] ?? initial), ...record.updatedStates };
      recent[key] = [...(recent[key] ?? []), ...record.results.map((r) => r.gameId)];
      records.push(record);
    },
  };
}
