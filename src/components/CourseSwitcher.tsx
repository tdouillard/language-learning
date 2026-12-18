import { useNavigate } from "react-router";
import { t, type UiLang } from "../i18n";
import { useActiveCourse, useCourses } from "../state";

/* Top-bar chips: one per active course ("DE from EN"), then "+ add". The active one is pressed. */
export function CourseSwitcher({ lang }: { lang: UiLang }) {
  const navigate = useNavigate();
  const { courses } = useCourses();
  const { courseId, setCourseId } = useActiveCourse();
  return (
    <div className="course-switcher" role="group" aria-label={t("app.course.switcher", lang)}>
      {courses.map((c) => (
        <button
          key={c.id}
          type="button"
          className="pb-btn pb-btn--ghost course-chip"
          aria-pressed={c.id === courseId}
          onClick={() => setCourseId(c.id)}
        >
          {t("app.course.chip", { target: c.target_lang.toUpperCase(), source: c.source_lang.toUpperCase() }, lang)}
        </button>
      ))}
      <button type="button" className="pb-btn pb-btn--ghost course-chip" aria-label={t("app.course.addLabel", lang)} onClick={() => navigate("/add-language")}>
        {t("app.course.add", lang)}
      </button>
    </div>
  );
}
