/* DEV ONLY (LEARNINGS_DEMO_MARKER_7f3a): local demo mode, `?demo=1[&role=member|admin][&course=nl-en][&lesson=nl.u3.d1]`,
   kept in sessionStorage. An empty value (`&lesson=`) clears that param. App.tsx only reaches this behind `import.meta.env.DEV`,
   so production builds drop it. Course and lesson are checked against the content by the seed, not here. */
import config from "../app.config.json";

export const DEMO_MARKER = "LEARNINGS_DEMO_MARKER_7f3a";

export interface DemoParams {
  role: "member" | "admin";
  /** Raw `<target>-<source>` as typed, e.g. "nl-en"; null = the default course. */
  course: string | null;
  /** Lesson id as typed, e.g. "nl.u3.d1"; null = the default seed. */
  lesson: string | null;
}

export interface CourseCodes { target: string; source: string }

const COURSE_RE = /^([a-z]{2,3})-([a-z]{2,3})$/;

/** `nl-en` -> { target: "nl", source: "en" }; null for anything else (including `de-de`). */
export function parseCourse(raw: string): CourseCodes | null {
  const m = COURSE_RE.exec(raw.trim());
  if (!m || m[1] === m[2]) return null;
  return { target: m[1], source: m[2] };
}

interface Saved { role?: unknown; course?: unknown; lesson?: unknown }

function readSaved(key: string): Saved | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

/** A param that is absent or empty counts as "not given". */
const given = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

export function readDemoParams(search: string = window.location.search): DemoParams | null {
  const q = new URLSearchParams(search);
  const key = config.demo.storageKey;
  if (q.get("demo") === "0") {
    sessionStorage.removeItem(key);
    return null;
  }
  const saved = readSaved(key);
  if (q.get("demo") !== "1" && !saved) return null;
  const asked = given(q.get("role")) ?? given(saved?.role) ?? "admin";
  const params: DemoParams = {
    role: asked === "member" ? "member" : "admin",
    course: q.has("course") ? given(q.get("course")) : given(saved?.course),
    lesson: q.has("lesson") ? given(q.get("lesson")) : given(saved?.lesson),
  };
  sessionStorage.setItem(key, JSON.stringify(params));
  return params;
}
