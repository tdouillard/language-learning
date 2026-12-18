/* DEV ONLY (LEARNINGS_DEMO_MARKER_7f3a): local demo mode, `?demo=1[&role=member|admin]`, kept in sessionStorage.
   App.tsx only reaches this behind `import.meta.env.DEV`, so production builds drop it. */
import config from "../app.config.json";

export const DEMO_MARKER = "LEARNINGS_DEMO_MARKER_7f3a";

export interface DemoParams { role: "member" | "admin" }

export function readDemoParams(search: string = window.location.search): DemoParams | null {
  const q = new URLSearchParams(search);
  const key = config.demo.storageKey;
  if (q.get("demo") === "0") {
    sessionStorage.removeItem(key);
    return null;
  }
  const saved = sessionStorage.getItem(key);
  if (q.get("demo") !== "1" && !saved) return null;
  const asked = q.get("role") ?? (saved ? (JSON.parse(saved) as DemoParams).role : "admin");
  const params: DemoParams = { role: asked === "member" ? "member" : "admin" };
  sessionStorage.setItem(key, JSON.stringify(params));
  return params;
}
