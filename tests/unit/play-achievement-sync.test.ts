import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { Achievement } from "../../src/content/types";
import { createMemoryRepo, type MemoryRepo } from "../../src/services";
import { DataProvider } from "../../src/state";
import { useAchievementSync } from "../../src/pages/play/useAchievementSync";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roots: { unmount(): void }[] = [];
afterEach(() => { roots.forEach((r) => act(() => r.unmount())); roots.length = 0; });

/** Only ids and conditions matter to the evaluator; the rest of the content shape is irrelevant here. */
const defs = (list: { id: string; type: string; count: number }[]) =>
  ({ achievements: async () => list.map((d) => ({ id: d.id, condition: { type: d.type, count: d.count } })) }) as unknown as { achievements(): Promise<Achievement[]> };

async function mount(repo: MemoryRepo, loader: ReturnType<typeof defs>) {
  const out = { sync: null as null | (() => Promise<string[]>) };
  function Probe(): ReactNode { out.sync = useAchievementSync(loader); return null; }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.createElement("div"));
  roots.push(root);
  act(() => root.render(createElement(DataProvider, { repo, userId: "u1", queryClient: client, children: createElement(Probe) })));
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return out;
}

describe("play: achievement sync at the end of a session", () => {
  it("unlocks the achievements the learner already meets, once", async () => {
    const repo = createMemoryRepo();
    const out = await mount(repo, defs([{ id: "first-day", type: "sessions", count: 0 }, { id: "far-away", type: "words_learned", count: 999 }]));
    const first = await out.sync!();
    expect(first).toEqual(["first-day"]);
    expect((await repo.listAchievements()).map((a) => a.achievement_id)).toEqual(["first-day"]);
    expect(await out.sync!()).toEqual([]);
  });
});
