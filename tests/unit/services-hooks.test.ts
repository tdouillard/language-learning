import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryRepo, DEFAULT_PREFS } from "../../src/services";
import { DataProvider, useActiveCourse, useCourses, useFlags, useSettings } from "../../src/state";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const roots: { unmount(): void }[] = [];
afterEach(() => { roots.forEach((r) => act(() => r.unmount())); roots.length = 0; localStorage.clear(); });

async function mount<T>(hook: () => T, repo = createMemoryRepo()) {
  const out = { current: undefined as unknown as T };
  function Probe(): ReactNode { out.current = hook(); return null; }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  roots.push(root);
  act(() => root.render(createElement(DataProvider, { repo, userId: "u1", queryClient: client, children: createElement(Probe) })));
  await tick();
  return { out, repo };
}

describe("state hooks", () => {
  it("settings: defaults, optimistic update, rollback on failure", async () => {
    const { out, repo } = await mount(useSettings);
    expect(out.current.settings).toEqual(DEFAULT_PREFS);
    await act(async () => { await out.current.update({ audioOn: false }); });
    await tick();
    expect(out.current.settings.audioOn).toBe(false);
    expect((await repo.getSettings()).audioOn).toBe(false);
    repo.fail = () => new Error("down");
    await act(async () => { await out.current.update({ reducedMotion: true }).catch(() => undefined); });
    await tick();
    expect(out.current.settings.reducedMotion).toBe(false);
    expect(out.current.settings.audioOn).toBe(false);
  });
  it("flags: defaults then admin change", async () => {
    const { out } = await mount(useFlags);
    expect(out.current.featureEnabled("translator")).toBe(true);
    expect(out.current.gameEnabled("boss-typer")).toBe(true);
    await act(async () => { await out.current.setFlag("games", { "boss-typer": false }); });
    await tick();
    expect(out.current.gameEnabled("boss-typer")).toBe(false);
  });
  it("courses and active course: the new course becomes active and the choice is stored per user", async () => {
    const { out } = await mount(() => ({ c: useCourses(), a: useActiveCourse() }));
    expect(out.current.a.course).toBeNull();
    await act(async () => { await out.current.c.addCourse({ target_lang: "de", source_lang: "en" }); });
    await act(async () => { await out.current.c.addCourse({ target_lang: "nl", source_lang: "en" }); });
    await tick();
    expect(out.current.a.course?.target_lang).toBe("nl");
    expect(localStorage.getItem("learnings.activeCourse.u1")).toBe(out.current.a.courseId);
    await act(async () => { await out.current.c.archiveCourse(out.current.a.courseId as string); });
    await tick();
    expect(out.current.a.course?.target_lang).toBe("de");
  });
});
