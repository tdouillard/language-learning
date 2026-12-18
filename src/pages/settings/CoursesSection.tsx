import { useState } from "react";
import { t, type UiLang } from "../../i18n";
import { useActiveCourse, useCourses, useFlags } from "../../state";
import { pairKey } from "./logic";
import { useSave } from "./useSave";
import type { LanguageOption } from "./useLanguages";

interface Props { lang: UiLang; languages: LanguageOption[] | null; failed: boolean }

/* Active courses (several at once), add a pair, archive one, choose which one the Play tab uses. */
export function CoursesSection({ lang, languages, failed }: Props) {
  const { courses, addCourse, archiveCourse } = useCourses();
  const { courseId, setCourseId } = useActiveCourse();
  const { languageEnabled } = useFlags();
  const save = useSave();
  const [target, setTarget] = useState("");
  const [source, setSource] = useState("");

  const offered = (languages ?? []).filter((l) => languageEnabled(l.code));
  const nameOf = (code: string) => languages?.find((l) => l.code === code)?.name ?? code.toUpperCase();
  const taken = new Set(courses.map((c) => pairKey(c.target_lang, c.source_lang)));
  const same = Boolean(target) && target === source;
  const duplicate = Boolean(target && source) && taken.has(pairKey(target, source));
  const ready = Boolean(target && source) && !same && !duplicate;
  const problem = same ? "settings.courses.same" : duplicate ? "settings.courses.duplicate" : null;

  const add = async () => {
    if (!ready) return;
    if (await save.run(() => addCourse({ target_lang: target, source_lang: source }))) { setTarget(""); setSource(""); }
  };

  return (
    <>
      <h2 className="pb-settings__section-title" id="settings-courses">{t("settings.courses.title", lang)}</h2>
      <p className="pb-settings__section-hint">{t("settings.courses.hint", lang)}</p>

      {courses.length === 0 && <p className="pb-muted">{t("settings.courses.empty", lang)}</p>}
      <ul className="settings-list">
        {courses.map((c) => (
          <li key={c.id} className="pb-setting">
            <span>
              <span className="pb-setting__label">
                {t("settings.courses.pair", { target: nameOf(c.target_lang), source: nameOf(c.source_lang) }, lang)}
              </span>
              {c.id === courseId && <span className="pb-tag pb-tag--accent">{t("settings.courses.current", lang)}</span>}
            </span>
            <span className="pb-setting__control">
              {c.id !== courseId && (
                <button type="button" className="pb-btn" onClick={() => setCourseId(c.id)}>{t("settings.courses.use", lang)}</button>
              )}
              <button
                type="button"
                className="pb-btn pb-btn--danger"
                onClick={() => void save.run(() => archiveCourse(c.id))}
                aria-label={t("settings.courses.archiveFor", { name: nameOf(c.target_lang) }, lang)}
              >
                {t("settings.courses.archive", lang)}
              </button>
            </span>
          </li>
        ))}
      </ul>

      <h3 className="pb-eyebrow settings-sub">{t("settings.courses.addTitle", lang)}</h3>
      {failed && <p className="pb-alert pb-alert--bad" role="alert">{t("settings.courses.loadFailed", lang)}</p>}
      {languages && offered.length < 2 && <p className="pb-muted">{t("settings.courses.needTwo", lang)}</p>}
      <div className="settings-add">
        <label className="settings-field">
          <span className="pb-setting__label">{t("settings.courses.target", lang)}</span>
          <select className="pb-select" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">{t("settings.courses.choose", lang)}</option>
            {offered.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
        <label className="settings-field">
          <span className="pb-setting__label">{t("settings.courses.source", lang)}</span>
          <select className="pb-select" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">{t("settings.courses.choose", lang)}</option>
            {offered.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
        <button type="button" className="pb-btn pb-btn--primary" disabled={!ready} onClick={() => void add()}>
          {t("settings.courses.add", lang)}
        </button>
      </div>
      {problem && <p className="pb-setting__error" role="status">{t(problem, lang)}</p>}
    </>
  );
}
