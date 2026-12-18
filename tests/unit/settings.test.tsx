import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { GAMES } from "../../src/games/registry";
import { THEME_IDS } from "../../src/games/types";
import { setUiLang, t } from "../../src/i18n";
import { SettingsPage } from "../../src/pages/SettingsPage";
import { availableGames, changeGame, changeTheme } from "../../src/pages/settings/logic";
import { createMemoryRepo, DEFAULT_FLAGS, DEFAULT_PREFS, type MemoryRepo } from "../../src/services";
import { DataProvider } from "../../src/state";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const roots: { unmount(): void }[] = [];
const name = (k: string) => t(k, "en");

const names = (en: string) => ({ en, fr: en, de: en, nl: en });
const loader = { index: async () => ({ hash: "h", concepts: "c", languages: [
  { code: "de", name: names("German"), files: { language: "", lexicon: "", grammar: "", curriculum: "" } },
  { code: "en", name: names("English"), files: { language: "", lexicon: "", grammar: "", curriculum: "" } },
  { code: "nl", name: names("Dutch"), files: { language: "", lexicon: "", grammar: "", curriculum: "" } },
] }) } as never;
const auth = { accountUrl: () => "https://hub.example/account", signOut: vi.fn(async () => undefined) };

async function mount(repo: MemoryRepo = createMemoryRepo()) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push({ unmount: () => { act(() => root.unmount()); host.remove(); } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => root.render(createElement(DataProvider, {
    repo, userId: "u1", queryClient: client, children: createElement(SettingsPage, { loader, auth }),
  })));
  await tick();
  return { host, repo };
}

const click = async (el: Element | null | undefined) => { await act(async () => { (el as HTMLElement).click(); }); await tick(); };
const tab = async (host: HTMLElement, label: string) => click([...host.querySelectorAll(".pb-settings__tab")].find((b) => b.textContent?.includes(label)));
const sw = (host: HTMLElement, label: string) => host.querySelector<HTMLInputElement>(`input[role="switch"][aria-label="${label}"]`);
const select = async (el: HTMLSelectElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set?.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

beforeEach(() => setUiLang("en"));
afterEach(() => { roots.forEach((r) => r.unmount()); roots.length = 0; localStorage.clear(); });

describe("settings rules", () => {
  it("refuses to turn off the last theme or the last game", () => {
    let prefs = DEFAULT_PREFS;
    for (const theme of THEME_IDS.slice(0, -1)) {
      const c = changeTheme(prefs, DEFAULT_FLAGS, theme, false);
      expect("patch" in c).toBe(true);
      if ("patch" in c) prefs = { ...prefs, ...c.patch };
    }
    expect(changeTheme(prefs, DEFAULT_FLAGS, THEME_IDS.at(-1) as never, false)).toEqual({ blocked: "lastTheme" });
    const only = GAMES.filter((g) => g.theme === THEME_IDS.at(-1));
    for (const g of only.slice(0, -1)) {
      const c = changeGame(prefs, DEFAULT_FLAGS, g.id, false);
      if ("patch" in c) prefs = { ...prefs, ...c.patch };
    }
    expect(changeGame(prefs, DEFAULT_FLAGS, only.at(-1)?.id ?? "", false)).toEqual({ blocked: "lastGame" });
  });

  it("counts admin-disabled themes as already off", () => {
    const flags = { ...DEFAULT_FLAGS, themes: { comics: false, thriller: false, kitchen: false } };
    expect(changeTheme(DEFAULT_PREFS, flags, "video-games", false)).toEqual({ blocked: "lastTheme" });
    expect(availableGames(DEFAULT_PREFS, flags).every((g) => g.theme === "video-games")).toBe(true);
  });
});

describe("settings page", () => {
  it("persists a theme toggle and will not switch off the last one", async () => {
    const { host, repo } = await mount();
    await tab(host, "Themes");
    for (const theme of THEME_IDS.slice(0, -1)) await click(sw(host, name(`games.theme.${theme}`)));
    expect((await repo.getSettings()).disabledThemes).toEqual(THEME_IDS.slice(0, -1));
    const last = sw(host, name(`games.theme.${THEME_IDS.at(-1)}`));
    await click(last);
    expect((await repo.getSettings()).disabledThemes).toEqual(THEME_IDS.slice(0, -1));
    expect(last?.checked).toBe(true);
    expect(host.textContent).toContain(name("settings.themes.lastTheme"));
  });

  it("persists an individual game toggle and shows saved", async () => {
    const { host, repo } = await mount();
    await tab(host, "Themes");
    await click(sw(host, name("games.pixel-blaster.title")));
    expect((await repo.getSettings()).disabledGames).toEqual(["pixel-blaster"]);
    expect(host.querySelector('[role="status"]')?.textContent).toContain("Saved");
  });

  it("shows an admin-disabled theme as disabled with the reason", async () => {
    const repo = createMemoryRepo();
    await repo.setFlag("themes", { comics: false });
    const { host } = await mount(repo);
    await tab(host, "Themes");
    const box = sw(host, name("games.theme.comics"));
    expect(box?.disabled).toBe(true);
    expect(box?.checked).toBe(false);
    expect(host.textContent).toContain(name("settings.themes.adminOff"));
  });

  it("manual mode lists only the games that are on", async () => {
    const repo = createMemoryRepo();
    await repo.saveSettings({ ...DEFAULT_PREFS, gameMode: "manual", disabledThemes: ["comics"], disabledGames: ["pixel-blaster"] });
    const { host } = await mount(repo);
    await tab(host, "Learning mode");
    const labels = [...host.querySelectorAll(".settings-manual .settings-chip")].map((l) => l.textContent);
    expect(labels).toContain(name("games.boss-typer.title"));
    expect(labels).not.toContain(name("games.pixel-blaster.title"));
    expect(labels).not.toContain(name("games.speech-bubble.title"));
    const expected = GAMES.filter((g) => g.theme !== "comics" && g.id !== "pixel-blaster").length;
    expect(host.querySelectorAll(".settings-theme .settings-chip")).toHaveLength(expected);
  });

  it("switches between recommended and manual and keeps the choice", async () => {
    const { host, repo } = await mount();
    await tab(host, "Learning mode");
    expect(host.querySelector(".settings-manual")).toBeNull();
    await click(host.querySelectorAll<HTMLInputElement>('input[name="gameMode"]')[1]);
    expect((await repo.getSettings()).gameMode).toBe("manual");
    expect(host.querySelector(".settings-manual")).not.toBeNull();
  });

  it("adds a course from the index, refuses duplicates and same-language pairs, and archives", async () => {
    const { host, repo } = await mount();
    const [target, source] = [...host.querySelectorAll<HTMLSelectElement>(".settings-add select")];
    const add = [...host.querySelectorAll<HTMLButtonElement>(".settings-add button")][0];
    expect(add.disabled).toBe(true);
    await select(target, "de");
    await select(source, "de");
    expect(add.disabled).toBe(true);
    expect(host.textContent).toContain(name("settings.courses.same"));
    await select(source, "en");
    await click(add);
    expect((await repo.listCourses()).map((c) => [c.target_lang, c.source_lang])).toEqual([["de", "en"]]);
    expect(host.textContent).toContain("German from English");
    await select(target, "de");
    await select(source, "en");
    expect(host.textContent).toContain(name("settings.courses.duplicate"));
    expect(add.disabled).toBe(true);
    await select(target, "nl");
    await click(add);
    expect(host.querySelectorAll(".settings-list li")).toHaveLength(2);
    await click(host.querySelector(".settings-list button.pb-btn--danger"));
    expect((await repo.listCourses()).filter((c) => c.active)).toHaveLength(1);
  });

  it("saves the dashboard opt-in and the display name", async () => {
    const { host, repo } = await mount();
    await tab(host, "Privacy");
    await click(sw(host, name("settings.privacy.optIn")));
    expect((await repo.getProfile())?.dashboard_opt_in).toBe(true);
    const input = host.querySelector<HTMLInputElement>("#settings-name") as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, " Ada ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(host.querySelector('form button[type="submit"]'));
    expect((await repo.getProfile())?.display_name).toBe("Ada");
  });

  it("applies the interface language live and saves it", async () => {
    const { host, repo } = await mount();
    await tab(host, "Session");
    await select(host.querySelector("#settings-lang") as HTMLSelectElement, "fr");
    await tick();
    expect((await repo.getSettings()).uiLang).toBe("fr");
    expect(host.querySelector("h1")?.textContent).toBe(t("nav.settings", "fr"));
  });

  it("shows an error and undoes the change when the save fails", async () => {
    const { host, repo } = await mount();
    await tab(host, "Session");
    repo.fail = () => new Error("down");
    const motion = sw(host, name("settings.session.motion"));
    await click(motion);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not save");
    expect(motion?.checked).toBe(false);
  });

  it("links to the Hub account page and signs out", async () => {
    const { host } = await mount();
    await tab(host, "Account");
    expect(host.querySelector<HTMLAnchorElement>("a.pb-btn")?.getAttribute("href")).toBe("https://hub.example/account");
    await click(host.querySelector(".pb-btn--danger"));
    expect(auth.signOut).toHaveBeenCalled();
  });
});
