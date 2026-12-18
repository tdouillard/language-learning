import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { createContentLoader } from "../content/loader";
import type { UiLang } from "../i18n";
import { useCommunityStats, useFlags } from "../state";
import { CommunityView } from "./community/CommunityView";

const loader = createContentLoader();

/** Achievement id to its title in the UI language, so milestones read as words, not ids. */
function useAchievementTitles(lang: UiLang): Record<string, string> {
  const [titles, setTitles] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    loader.achievements().then(
      (list) => live && setTitles(Object.fromEntries(list.flatMap((a) => (a.title ? [[a.id, a.title[lang] ?? a.title.en ?? a.id]] : [])))),
      () => undefined,
    );
    return () => { live = false; };
  }, [lang]);
  return titles;
}

export function CommunityPage() {
  const { lang } = useOutletContext<{ lang: UiLang }>();
  const navigate = useNavigate();
  const { featureEnabled } = useFlags();
  const enabled = featureEnabled("dashboard");
  const { stats, isLoading } = useCommunityStats(enabled);
  const titles = useAchievementTitles(lang);
  return (
    <CommunityView
      lang={lang} enabled={enabled} stats={stats} loading={isLoading} achievementTitles={titles}
      onOpenSettings={() => void navigate("/settings")}
    />
  );
}
