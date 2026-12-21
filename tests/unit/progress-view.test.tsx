import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ContentLoader } from "../../src/content/loader";
import type { Achievement, Concept, LanguageBundle } from "../../src/content/types";
import { createMemoryRepo } from "../../src/services";
import { DataProvider } from "../../src/state";
import { ProgressView } from "../../src/pages/progress/ProgressView";
import { useProgressData } from "../../src/pages/progress/useProgressData";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 10)); });
const roots: { unmount(): void }[] = [];
afterEach(() => { roots.forEach((r) => act(() => r.unmount())); roots.length = 0; localStorage.clear(); });

const concepts: Concept[] = [{ id: "a", pos: "noun", tags: [], cefr: "A1" }, { id: "b", pos: "noun", tags: [], cefr: "A1" }];
const de: LanguageBundle = {
  language: { code: "de", name: { en: "German" }, script: "latin", tts: {}, features: {}, articles: {} },
  lexicon: [
    { concept: "a", lemma: "Apfel", features: {}, forms: {}, examples: [] },
    { concept: "b", lemma: "Brot", features: {}, forms: {}, examples: [] },
  ],
  grammar: [],
  dialogues: [],
  curriculum: { units: [{ id: "u1", cefr: "A1", title: { en: "U" }, lessons: [
    { id: "l1", title: { en: "Basics" }, concepts: ["a"], grammar: [], unlock: { after: null } },
    { id: "l2", title: { en: "More" }, concepts: ["b"], grammar: [], unlock: { after: "l1" } },
  ] }] },
};
const achievements: Achievement[] = [
  { id: "first", icon: "🎮", title: { en: "First steps" }, hint: { en: "Finish one session." }, condition: { type: "sessions", count: 1 } },
  { id: "ten", icon: "🌱", title: { en: "Ten words" }, hint: { en: "Learn ten words." }, condition: { type: "words_learned", count: 10 } },
];
const loader = {
  index: async () => ({ hash: "h", concepts: "c", languages: [{ code: "de", name: { en: "German" }, files: {} }] }),
  concepts: async () => concepts,
  achievements: async () => achievements,
  translator: async () => null,
  language: async () => de,
} as unknown as ContentLoader;

function View(): ReactNode {
  const data = useProgressData(loader);
  return createElement(ProgressView, { data, lang: "en", onPlayWord: vi.fn() });
}

async function mount(repo = createMemoryRepo()) {
  const host = document.createElement("div");
  const root = createRoot(host);
  roots.push(root);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => root.render(createElement(MemoryRouter, null, createElement(DataProvider, { repo, userId: "u1", queryClient: client, children: createElement(View) }))));
  await tick();
  await tick();
  return { host, repo };
}
const click = (host: HTMLElement, label: string) =>
  act(() => { [...host.querySelectorAll("button")].find((b) => b.textContent === label)?.click(); });

describe("ProgressView with the in-memory repo", () => {
  it("shows an empty state with a Play action when there is no course", async () => {
    const { host } = await mount();
    expect(host.textContent).toContain("Pick a language");
    expect(host.querySelector("a")?.textContent).toBe("Play");
  });

  it("shows tabs, locked achievements with their hint, locked games and locked words", async () => {
    const repo = createMemoryRepo();
    const course = await repo.addCourse({ target_lang: "de", source_lang: "en" });
    const { host } = await mount(repo);
    expect(host.textContent).toContain("German");
    expect(host.textContent).toContain("Day streak");

    click(host, "Achievements");
    expect(host.textContent).toContain("0 of 2 unlocked");
    expect(host.textContent).toContain("Finish one session.");
    expect(host.textContent).toContain("Locked");

    click(host, "Games");
    expect(host.textContent).toContain("Not played yet");

    click(host, "Vocabulary");
    expect(host.textContent).toContain("Brot");
    const rows = [...host.querySelectorAll(".prog-word")];
    expect(rows.find((r) => r.textContent?.includes("Brot"))?.className).toContain("prog-word--locked");
    expect(rows.find((r) => r.textContent?.includes("Apfel"))?.className).toContain("prog-word--new");
    expect(course.id).toBeTruthy();
  });

  it("reflects played sessions, unlocked achievements and learned words", async () => {
    const repo = createMemoryRepo();
    const course = await repo.addCourse({ target_lang: "de", source_lang: "en" });
    await repo.saveSession({
      id: "s1", course_id: course.id, mode: "recommended", xp: 20, started_at: new Date().toISOString(), ended_at: new Date().toISOString(),
      games: [{ id: "g1", game_id: "pixel-blaster", score: 80, accuracy: 1, duration_ms: 1000, item_results: [] }],
    });
    await repo.upsertItemStates(course.id, [{
      course_id: course.id, item_id: "a", due: new Date().toISOString(), stability: 999, difficulty: 3, elapsed_days: 0, scheduled_days: 9, reps: 3, lapses: 0, state: 2, last_review: null,
    }]);
    await repo.unlockAchievement("first", null);
    const { host } = await mount(repo);

    click(host, "Achievements");
    expect(host.textContent).toContain("1 of 2 unlocked");
    expect(host.textContent).toContain("Unlocked on");

    click(host, "Lessons");
    expect(host.textContent).toContain("Basics");
    expect(host.textContent).toContain("100% mastered");

    click(host, "Sessions");
    expect(host.textContent).toContain("20 XP");

    click(host, "Vocabulary");
    expect(host.querySelector(".prog-word--learned")?.textContent).toContain("Apfel");
    expect(host.querySelector(".prog-word--locked")).toBeNull(); // lesson 2 opened
  });
});
