import { resolveLang, type UiLang } from "../i18n";

/* The translator's own strings: src/i18n/locales/<lang>/translator.json (kept apart from the shared UI namespace). */
const files = import.meta.glob<Record<string, string>>("../i18n/locales/*/translator.json", {
  eager: true,
  import: "default",
});

function dictionary(lang: UiLang): Record<string, string> {
  return files[`../i18n/locales/${lang}/translator.json`] ?? {};
}

export function tr(key: string, lang: UiLang, vars: Record<string, string | number> = {}): string {
  const raw = dictionary(resolveLang(lang))[key] ?? dictionary("en")[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
