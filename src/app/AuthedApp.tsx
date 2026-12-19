import { t, type UiLang } from "../i18n";
import { AppFrame } from "../components/AppFrame";
import { Shell } from "../components/Shell";
import type { Repo } from "../services/repo";
import { DataProvider, useCourses } from "../state";
import { Onboarding } from "./Onboarding";
import { PlayEnvBridge } from "./PlayEnvBridge";
import { useUiLangSync } from "./useUiLangSync";

/* No course yet: the first-run onboarding replaces the shell's menu (the top bar and account stay) until one exists. */
function CourseGate({ role, lang }: { role: string; lang: UiLang }) {
  useUiLangSync();
  const { courses, isLoading } = useCourses();
  if (isLoading) return <AppFrame lang={lang}><p className="pb-muted" role="status">{t("loading", lang)}</p></AppFrame>;
  if (courses.length === 0) return <AppFrame lang={lang}><Onboarding lang={lang} mode="first" /></AppFrame>;
  return <Shell role={role} lang={lang} />;
}

/* The signed-in app: data layer, Play environment, onboarding gate, then the shell (its routes are App's children). */
export function AuthedApp({ repo, userId, role, lang }: { repo: Repo; userId: string; role: string; lang: UiLang }) {
  return (
    <DataProvider repo={repo} userId={userId}>
      <PlayEnvBridge>
        <CourseGate role={role} lang={lang} />
      </PlayEnvBridge>
    </DataProvider>
  );
}
