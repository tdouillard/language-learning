import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { changelogSections, changelogTexts, defineHubElements, parseChangelog, translatedSections } from "hub/kit";
import { version } from "../../package.json";
import changelog from "../../CHANGELOG.md?raw";
import frChangelog from "../../CHANGELOG.fr.md?raw";
import nlChangelog from "../../CHANGELOG.nl.md?raw";
import { setUiLang } from "../../src/i18n";
import { changelogLabels } from "../../src/i18n/changelogLabels";
import { SettingsPage } from "../../src/pages/SettingsPage";
import { createMemoryRepo } from "../../src/services";
import { DataProvider } from "../../src/state";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const tick = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
const roots: { unmount(): void }[] = [];
const loader = { index: async () => ({ hash: "h", concepts: "c", languages: [] }) } as never;
const auth = { accountUrl: () => "https://hub.example/account", signOut: vi.fn(async () => undefined) };

async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push({
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() =>
    root.render(
      createElement(DataProvider, {
        repo: createMemoryRepo(),
        userId: "u1",
        queryClient: client,
        children: createElement(SettingsPage, { loader, auth }),
      }),
    ),
  );
  await tick();
  return host;
}

const line = (host: HTMLElement) => host.querySelector<HTMLButtonElement>("hub-changelog .hub-changelog-line");
const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');

beforeAll(() => {
  defineHubElements();
});
beforeEach(() => setUiLang("en"));
afterEach(() => {
  roots.forEach((r) => r.unmount());
  roots.length = 0;
  localStorage.clear();
  document.querySelectorAll(".hub-changelog-backdrop").forEach((node) => node.remove());
});

describe("the version line of the settings page", () => {
  it("shows the version of package.json and opens the panel", async () => {
    const host = await mount();
    expect(line(host)?.textContent).toBe(`Version ${version} · What's new`);
    await act(async () => {
      line(host)?.click();
    });
    await vi.waitFor(() => expect(panel()).not.toBeNull());
    expect(panel()?.getAttribute("aria-labelledby")).toBeTruthy();
  });

  it("shows the top entry of the real CHANGELOG.md in the panel", async () => {
    const host = await mount();
    const top = parseChangelog(changelog)[0];
    expect(top.version).toBe(version);
    await act(async () => {
      line(host)?.click();
    });
    await vi.waitFor(() => expect(panel()?.textContent).toContain(`Version ${top.version}`));
    expect(panel()?.textContent).toContain(changelogSections(top)[0].items[0]);
  });

  it("closes with Escape and gives the focus back to the line", async () => {
    const host = await mount();
    await act(async () => {
      line(host)?.click();
    });
    await vi.waitFor(() => expect(panel()).not.toBeNull());
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(line(host));
  });

  it("follows the interface language, with Dutch labels from the app", async () => {
    const host = await mount();
    await act(async () => {
      setUiLang("nl");
    });
    await tick();
    expect(line(host)?.textContent).toBe(`Versie ${version} · Wat is er nieuw`);
    await act(async () => {
      setUiLang("en");
    });
    await tick();
    expect(line(host)?.textContent).toBe(`Version ${version} · What's new`);
  });
});

describe("the panel in the language of the page", () => {
  const translations = { fr: frChangelog, nl: nlChangelog } as const;

  for (const lang of ["fr", "nl"] as const) {
    it(`shows the translated top entry in ${lang}, its lists marked "${lang}"`, async () => {
      // The expected texts come from the files: the English top entry, and the translation of the same version.
      const top = parseChangelog(changelog)[0];
      const sections = translatedSections(top, parseChangelog(translations[lang])[0]);
      expect(sections.every((section) => section.translated)).toBe(true);
      const englishItem = changelogSections(top)[0].items[0];
      const translatedItem = sections[0].items[0];
      expect(translatedItem).not.toBe(englishItem);

      const host = await mount();
      await act(async () => {
        setUiLang(lang);
      });
      await tick();
      await act(async () => {
        line(host)?.click();
      });
      await vi.waitFor(() => expect(panel()?.textContent).toContain(translatedItem));
      expect(panel()?.textContent).toContain(top.version);
      expect(panel()?.textContent).not.toContain(englishItem);
      // The first version of the panel is the top one: its lists are the translated ones.
      const topVersion = panel()?.querySelector(".hub-changelog-version");
      expect(topVersion?.querySelectorAll(`ul[lang="${lang}"]`)).toHaveLength(sections.length);
      expect(topVersion?.querySelectorAll('ul[lang="en"]')).toHaveLength(0);
    });
  }
});

describe("Dutch labels of <hub-changelog>", () => {
  it("has every text the element uses, none empty", () => {
    const keys = Object.keys(changelogTexts("en", {})).sort();
    const dutch = changelogLabels("nl");
    expect(Object.keys(dutch).sort()).toEqual(keys);
    for (const key of keys) expect(dutch[key as keyof typeof dutch]?.trim(), key).toBeTruthy();
    expect(changelogLabels("fr")).toEqual({});
  });
});
