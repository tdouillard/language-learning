import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { UI_LANGS, setUiLang, t, type UiLang } from "../i18n";
import { useCourses, useFlags } from "../state";
import { useLanguages } from "./useLanguages";

const uiName = (code: string, ui: UiLang) => new Intl.DisplayNames([ui], { type: "language" }).of(code) ?? code;

/* First run (no course yet) and the "add language" flow: pick the language to learn and the one you speak.
   The first run also picks the app language. One primary button. */
export function Onboarding({ lang, mode }: { lang: UiLang; mode: "first" | "add" }) {
  const navigate = useNavigate();
  const { languageEnabled } = useFlags();
  const { options, loading, failed } = useLanguages(lang, languageEnabled);
  const { courses, addCourse } = useCourses();
  const [target, setTarget] = useState("");
  const [source, setSource] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const k = (key: string) => t(`app.${mode === "first" ? "onboarding" : "add"}.${key}`, lang);

  // Defaults: you speak the app language (when it has content), and learn the first other language.
  useEffect(() => {
    if (!options.length || source) return;
    const src = options.find((o) => o.code === lang)?.code ?? options.find((o) => o.code === "en")?.code ?? options[0].code;
    setSource(src);
    setTarget(options.find((o) => o.code !== src)?.code ?? "");
  }, [options, lang, source]);

  const same = target !== "" && target === source;
  const exists = courses.some((c) => c.target_lang === target && c.source_lang === source);

  async function submit() {
    setBusy(true);
    setError(false);
    try {
      await addCourse({ target_lang: target, source_lang: source });
      if (mode === "add") navigate("/");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const select = (label: string, value: string, set: (v: string) => void) => (
    <label className="pb-field">
      <span className="pb-label">{label}</span>
      <select className="pb-input" value={value} onChange={(e) => set(e.target.value)}>
        {options.map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}
      </select>
    </label>
  );

  return (
    <main className="pb-view onboarding">
      <h1 className="pb-view__title">{k("title")}</h1>
      <p className="pb-view__sub">{k("text")}</p>
      {loading ? <p className="pb-muted" role="status">{t("app.onboarding.loading", lang)}</p> : null}
      {failed || (!loading && options.length === 0) ? <p className="pb-alert pb-alert--warn" role="alert">{t("app.onboarding.noLanguages", lang)}</p> : null}
      {options.length > 0 ? (
        <div className="pb-stack">
          {mode === "first" ? (
            <label className="pb-field">
              <span className="pb-label">{t("app.onboarding.uiLang", lang)}</span>
              <select className="pb-input" value={lang} onChange={(e) => setUiLang(e.target.value)}>
                {UI_LANGS.map((c) => <option key={c} value={c}>{uiName(c, lang)}</option>)}
              </select>
            </label>
          ) : null}
          {select(t("app.onboarding.target", lang), target, setTarget)}
          {select(t("app.onboarding.source", lang), source, setSource)}
          {same ? <p className="pb-alert pb-alert--warn" role="alert">{t("app.onboarding.sameLang", lang)}</p> : null}
          {error ? <p className="pb-alert pb-alert--bad" role="alert">{t("app.onboarding.error", lang)}</p> : null}
          <div className="pb-btn-row">
            <button type="button" className="pb-btn pb-btn--primary pb-btn--lg" disabled={busy || same || !target || !source || (mode === "add" && exists)} onClick={() => void submit()}>
              {k(mode === "first" ? "start" : "button")}
            </button>
            {mode === "add" ? <button type="button" className="pb-btn pb-btn--ghost" onClick={() => navigate(-1)}>{t("app.add.cancel", lang)}</button> : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}
