import { useMemo } from "react";
import { useUiLang } from "../i18n";
import { useActiveCourse } from "../state";
import type { Course } from "../services/schemas";
import { useCourseContent } from "./play/useCourseContent";
import type { CourseContent } from "./play/useCourseContent";
import { TestScreen } from "./test/TestScreen";
import { useT } from "./test/useT";

function Loaded({ course }: { course: Course }) {
  const lang = useUiLang();
  const pair = useMemo(() => ({ target: course.target_lang, source: course.source_lang }), [course.target_lang, course.source_lang]);
  const content = useCourseContent(pair, lang);
  return <TestScreen content={content} course={course} />;
}

/** Fluency test tab. `content` lets tests (or a host that already loaded the course) skip the network loader. */
export function TestPage({ content }: { content?: CourseContent }) {
  const t = useT();
  const { course, isLoading } = useActiveCourse();
  let body;
  if (isLoading) body = <p className="pb-muted" role="status">{t("test.loading")}</p>;
  else if (!course) body = <p className="pb-alert pb-alert--info" role="status">{t("test.noCourse")}</p>;
  else body = content ? <TestScreen content={content} course={course} /> : <Loaded course={course} />;
  return (
    <section className="pb-stack">
      <h1 className="pb-view__title">{t("nav.test")}</h1>
      {body}
    </section>
  );
}

export default TestPage;
