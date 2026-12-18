import { afterEach, describe, expect, it } from "vitest";
import {
  DICTIONARIES, UI_LANGS, UI_LANG_KEY, getUiLang, interpolate, setHubLangFallback, setUiLang, subscribeUiLang, t,
} from "../../src/i18n";
import { buildDictionaries, flatten, parseLocalePath } from "../../src/i18n/dictionary";
import games from "../../config/games.json";

const NAMESPACE_FILES = import.meta.glob("../../src/i18n/locales/en/*.json");

describe("locale parity", () => {
  it("loads at least common and games for every language", () => {
    expect(Object.keys(NAMESPACE_FILES).length).toBeGreaterThanOrEqual(2);
    for (const l of UI_LANGS) expect(Object.keys(DICTIONARIES[l]).length).toBeGreaterThan(0);
  });
  it("has every en key in fr, de and nl (all namespaces)", () => {
    const en = Object.keys(DICTIONARIES.en);
    for (const l of UI_LANGS.filter((x) => x !== "en")) {
      expect(en.filter((k) => !(k in DICTIONARIES[l])), l).toEqual([]);
      expect(Object.keys(DICTIONARIES[l]).filter((k) => !(k in DICTIONARIES.en)), `${l} extra`).toEqual([]);
    }
  });
  it("keeps placeholders identical across languages", () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const l of UI_LANGS) for (const [k, v] of Object.entries(DICTIONARIES[l])) expect(ph(v), `${l}:${k}`).toBe(ph(DICTIONARIES.en[k]));
  });
  it("names every game", () => {
    for (const g of games.games) for (const l of UI_LANGS) {
      expect(t(g.titleKey, l)).not.toBe(g.titleKey);
      expect(t(`games.${g.id}.howto`, l)).not.toBe(`games.${g.id}.howto`);
    }
  });
  it("names every theme and skill", () => {
    for (const th of Object.keys(games.themes)) expect(t(`games.theme.${th}`, "fr")).not.toBe(`games.theme.${th}`);
    for (const s of new Set(games.games.flatMap((g) => g.skills))) expect(t(`games.skill.${s}`, "nl")).not.toContain("games.skill");
  });
});

describe("loader", () => {
  it("parses paths and namespaces keys", () => {
    expect(parseLocalePath("./locales/fr/play.json")).toEqual(["fr", "play"]);
    expect(flatten({ a: { b: "x" }, c: "y" })).toEqual({ "a.b": "x", c: "y" });
    const d = buildDictionaries({ "./locales/en/common.json": { default: { "nav.x": "X" } }, "./locales/en/play.json": { default: { start: "Go" } } });
    expect(d.en).toEqual({ "nav.x": "X", "play.start": "Go" });
  });
});

describe("t()", () => {
  it("interpolates {n}", () => {
    expect(interpolate("{n} of {total} {x}", { n: 3, total: 5 })).toBe("3 of 5 {x}");
  });
  it("falls back to en, then to the key", () => {
    expect(t("nav.play", "fr")).toBe("Jouer");
    expect(t("no.such.key", "de")).toBe("no.such.key");
  });
  it("accepts params and a language", () => {
    expect(interpolate(t("menu.signedInAs", "en"), { n: 1 })).toBe("Signed in as");
  });
  it("picks plural forms with Intl.PluralRules", async () => {
    const mod = await import("../../src/i18n/messages");
    DICTIONARIES.en["test.items_one"] = "{n} item";
    DICTIONARIES.en["test.items_other"] = "{n} items";
    DICTIONARIES.fr["test.items_one"] = "{n} élément";
    DICTIONARIES.fr["test.items_other"] = "{n} éléments";
    expect(mod.t("test.items", { n: 1 }, "en")).toBe("1 item");
    expect(mod.t("test.items", { n: 2 }, "en")).toBe("2 items");
    expect(mod.t("test.items", { n: 0 }, "fr")).toBe("0 élément");
    expect(mod.t("test.items", { n: 2 }, "de")).toBe("2 items");
    for (const k of Object.keys(DICTIONARIES.en)) if (k.startsWith("test.items")) delete DICTIONARIES.en[k];
    for (const k of Object.keys(DICTIONARIES.fr)) if (k.startsWith("test.items")) delete DICTIONARIES.fr[k];
  });
});

describe("ui language store", () => {
  const store = new Map<string, string>();
  const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  Object.defineProperty(globalThis, "localStorage", { value: ls, configurable: true });
  afterEach(() => { store.clear(); setHubLangFallback(() => undefined); });

  it("falls back to hub language, then en", () => {
    expect(getUiLang()).toBe("en");
    setHubLangFallback(() => "de");
    expect(getUiLang()).toBe("de");
    setHubLangFallback(() => "xx");
    expect(getUiLang()).toBe("en");
  });
  it("persists the choice, notifies subscribers, and drives t()", () => {
    let calls = 0;
    const stop = subscribeUiLang(() => calls++);
    expect(setUiLang("nl")).toBe("nl");
    expect(store.get(UI_LANG_KEY)).toBe("nl");
    expect(calls).toBe(1);
    expect(getUiLang()).toBe("nl");
    expect(t("nav.play")).toBe("Spelen");
    expect(setUiLang("zz")).toBe("en");
    stop();
    setUiLang("fr");
    expect(calls).toBe(2);
  });
});
