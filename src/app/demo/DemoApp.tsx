/* DEV ONLY (LEARNINGS_DEMO_MARKER_7f3a): the signed-in app on a seeded in-memory repo, no sign-in. */
import { useEffect, useState } from "react";
import type { UiLang } from "../../i18n";
import type { MemoryRepo } from "../../services";
import { AuthedApp } from "../AuthedApp";
import config from "../app.config.json";
import { readDemoParams } from "./params";
import { NO_REQUEST, seedDemoRepo } from "./seed";

export default function DemoApp({ role, lang }: { role: string; lang: UiLang }) {
  const [repo, setRepo] = useState<MemoryRepo | null>(null);
  useEffect(() => {
    let live = true;
    // App.tsx already read the params (and stored them); reading again only picks up the course and lesson.
    const params = readDemoParams();
    const request = params ? { course: params.course, lesson: params.lesson } : NO_REQUEST;
    void seedDemoRepo(request).then((r) => live && setRepo(r));
    return () => { live = false; };
  }, []);
  if (!repo) return <p className="pb-muted pb-view" role="status">…</p>;
  return <AuthedApp repo={repo} userId={config.demo.userId} role={role} lang={lang} />;
}
