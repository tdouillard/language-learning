import { useState } from "react";
import type { CourseContent } from "../play/useCourseContent";
import type { Course } from "../../services/schemas";
import { usePlacement } from "./usePlacement";
import type { Placement } from "./usePlacement";
import { useT } from "./useT";

type Phase = "offer" | "saving" | "done" | "failed" | "dismissed";

/** After the first test: optionally mark the lessons below the measured level as mastered. One primary action. */
function PlacementCard({ placement, cefr }: { placement: Placement; cefr: string }) {
  const t = useT();
  const [phase, setPhase] = useState<Phase>("offer");
  if (phase === "done") return <p className="pb-alert pb-alert--ok" role="status">{t("test.placement.done", { n: placement.lessons.length })}</p>;
  if (phase === "dismissed" || placement.lessons.length === 0) return null;
  const apply = async () => {
    setPhase("saving");
    try { await placement.apply(); setPhase("done"); } catch { setPhase("failed"); }
  };
  return (
    <section className="pb-card pb-card--pad" aria-labelledby="test-place">
      <h2 className="pb-card__title" id="test-place">{t("test.placement.title")}</h2>
      <p>{t("test.placement.text", { cefr, lessons: placement.lessons.length, words: placement.wordCount })}</p>
      <p className="pb-muted">{t("test.placement.note")}</p>
      {phase === "failed" && <p className="pb-alert pb-alert--bad" role="alert">{t("test.placement.failed")}</p>}
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block" disabled={phase === "saving"} onClick={() => void apply()}>
        {t("test.placement.apply")}
      </button>
      <button type="button" className="pb-btn pb-btn--ghost" onClick={() => setPhase("dismissed")}>{t("test.placement.skip")}</button>
    </section>
  );
}

/** Only offered after the very first test of a course. */
export function PlacementOffer({ course, content, cefr }: { course: Course; content: CourseContent; cefr: string }) {
  const placement = usePlacement(course, content.target, content.concepts, cefr);
  return <PlacementCard placement={placement} cefr={cefr} />;
}
