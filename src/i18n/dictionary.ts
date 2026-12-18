/* Builds one flat dictionary per language from src/i18n/locales/<lang>/<namespace>.json (picked up automatically).
   `common` keys keep their own names ("nav.play"); any other file adds its namespace as a prefix
   (play.json: { "start": "Go" } becomes "play.start"). Nested objects are flattened with dots. */
export const UI_LANGS = ["en", "fr", "de", "nl"] as const;
export type UiLang = (typeof UI_LANGS)[number];
export type Dictionary = Record<string, string>;

export const COMMON_NAMESPACE = "common";

export function flatten(value: unknown, prefix = "", out: Dictionary = {}): Dictionary {
  if (typeof value === "string") out[prefix] = value;
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}

/* Parses "…/locales/<lang>/<namespace>.json" paths into [lang, namespace]. */
export function parseLocalePath(path: string): [string, string] | null {
  const m = /\/locales\/([^/]+)\/([^/]+)\.json$/.exec(path);
  return m ? [m[1], m[2]] : null;
}

export function buildDictionaries(files: Record<string, unknown>): Record<UiLang, Dictionary> {
  const dicts = Object.fromEntries(UI_LANGS.map((l) => [l, {} as Dictionary])) as Record<UiLang, Dictionary>;
  for (const [path, mod] of Object.entries(files)) {
    const parsed = parseLocalePath(path);
    if (!parsed || !(UI_LANGS as readonly string[]).includes(parsed[0])) continue;
    const [lang, ns] = parsed;
    const data = (mod as { default?: unknown }).default ?? mod;
    Object.assign(dicts[lang as UiLang], flatten(data, ns === COMMON_NAMESPACE ? "" : ns));
  }
  return dicts;
}

const FILES = import.meta.glob("./locales/*/*.json", { eager: true });
export const DICTIONARIES = buildDictionaries(FILES);
