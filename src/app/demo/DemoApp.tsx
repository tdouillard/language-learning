/* DEV ONLY (LEARNINGS_DEMO_MARKER_7f3a): the signed-in app on a seeded in-memory repo, no sign-in. */
import { useEffect, useState } from "react";
import type { UiLang } from "../../i18n";
import type { MemoryRepo } from "../../services";
import { AuthedApp } from "../AuthedApp";
import config from "../app.config.json";
import { seedDemoRepo } from "./seed";

export default function DemoApp({ role, lang }: { role: string; lang: UiLang }) {
  const [repo, setRepo] = useState<MemoryRepo | null>(null);
  useEffect(() => {
    let live = true;
    void seedDemoRepo().then((r) => live && setRepo(r));
    return () => { live = false; };
  }, []);
  if (!repo) return <p className="pb-muted pb-view" role="status">…</p>;
  return <AuthedApp repo={repo} userId={config.demo.userId} role={role} lang={lang} />;
}
