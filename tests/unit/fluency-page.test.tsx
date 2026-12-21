import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { createContext } from "../../src/content/generators";
import { buildFluencyBank } from "../../src/content/generators/fluency-bank";
import type { FluencyQuestion } from "../../src/content/generators/fluency-bank";
import type { LanguageBundle } from "../../src/content/types";
import { learningConfig } from "../../src/learning/config";
import { seededRng } from "../../src/learning/rng";
import { createMemoryRepo } from "../../src/services";
import type { MemoryRepo } from "../../src/services/memoryRepo";
import { DataProvider } from "../../src/state";
import { TestPage } from "../../src/pages/TestPage";
import type { CourseContent } from "../../src/pages/play/useCourseContent";
import testCfg from "../../src/pages/test/test.config.json";
import { loadContent } from "../../tools/content/load";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const raw = loadContent(path.resolve(__dirname, "../../content"));
const concepts = raw.concepts.map((c) => c.value);
const bundle = (code: string): LanguageBundle => {
  const l = raw.languages[code];
  return { language: l.language!, lexicon: l.lexicon.map((x) => x.value), grammar: l.grammar.map((x) => x.value), dialogues: l.dialogues.map((x) => x.value), curriculum: l.curriculum ?? { units: [] } };
};
const content: CourseContent = {
  course: { target: "de", source: "en" }, target: bundle("de"), source: bundle("en"), concepts, error: null, loading: false,
};
const bank = buildFluencyBank(createContext(content.target!, content.source, concepts, seededRng(testCfg.bankSeed)));

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const roots: { unmount(): void }[] = [];
let host: HTMLElement;

function Where() {
  const loc = useLocation();
  return createElement("output", { "data-testid": "where" }, loc.pathname + loc.search);
}

async function mount(repo: MemoryRepo = createMemoryRepo()) {
  await repo.addCourse({ target_lang: "de", source_lang: "en" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(createElement(DataProvider, {
    repo, userId: "u1", queryClient: client,
    children: createElement(MemoryRouter, null, createElement(TestPage, { content }), createElement(Where)),
  })));
  await tick();
  await tick();
  return repo;
}

beforeAll(() => { (globalThis as { matchMedia?: unknown }).matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); });
afterEach(() => { roots.forEach((r) => act(() => r.unmount())); roots.length = 0; host?.remove(); localStorage.clear(); });

const buttonByText = (text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(text));
const click = async (el: Element | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); await tick(); };

/** The bank question currently on screen, found by its prompt and options. */
function current(): { q: FluencyQuestion; buttons: HTMLElement[] } {
  const buttons = [...host.querySelectorAll<HTMLElement>(".test-option")];
  const opts = buttons.map((b) => b.querySelector("span:nth-child(2)")?.textContent ?? "");
  const prompt = host.querySelector(".test-prompt")?.textContent ?? "";
  const hits = bank.questions.filter((q) => q.prompt === prompt && q.options.join("|") === opts.join("|"));
  expect(hits.length).toBeGreaterThan(0);
  return { q: hits[0], buttons };
}

async function runTest(pick: (q: FluencyQuestion) => number): Promise<number> {
  let asked = 0;
  while (!host.querySelector("#test-res")) {
    const { q, buttons } = current();
    await click(buttons[pick(q)]);
    await click(buttonByText("Next") ?? buttonByText("Finish test"));
    if (++asked > 200) throw new Error("test never finished");
  }
  return asked;
}

describe("fluency test page", () => {
  it("start screen explains the test and offers one primary action", async () => {
    await mount();
    expect(host.textContent).toContain("Check your level");
    expect(host.textContent).toContain("You can quit at any time");
    expect(host.querySelectorAll(".pb-btn--primary")).toHaveLength(1);
    expect(host.textContent).toContain("No test yet");
  });

  it("answering everything correctly gives a high result, saves it, and links to a focused session", async () => {
    const repo = await mount();
    await click(buttonByText("Start the test"));
    const asked = await runTest((q) => q.answer);
    expect(asked).toBe(bank.skills.length * learningConfig.fluency.itemsPerSkill);
    await tick();

    const saved = await repo.listTestResults((await repo.listCourses())[0].id);
    expect(saved).toHaveLength(1);
    expect(Object.keys(saved[0].scores).sort()).toEqual([...bank.skills].sort());
    expect(Object.values(saved[0].scores).every((s) => s >= 65)).toBe(true);
    expect(["B1", "B2"]).toContain(saved[0].cefr);
    expect(host.textContent).toContain(`Estimated level ${saved[0].cefr}`);
    expect(host.querySelectorAll(".test-bars progress")).toHaveLength(bank.skills.length);
    expect(host.querySelectorAll(".test-bars__num")).toHaveLength(bank.skills.length);

    await click(buttonByText("Practise these now"));
    expect(host.querySelector("[data-testid=where]")?.textContent).toMatch(/^\/\?focus=/);
  });

  it("answering everything wrong gives a lower level, focus on weak spots, and shows change since the last test", async () => {
    const repo = await mount();
    await click(buttonByText("Start the test"));
    await runTest((q) => (q.answer + 1) % q.options.length);
    await tick();
    const [low] = await repo.listTestResults((await repo.listCourses())[0].id);
    expect(["A0", "A1"]).toContain(low.cefr);
    expect(low.focus.length).toBeGreaterThan(0);
    expect(host.querySelectorAll(".test-focus__item").length).toBeLessThanOrEqual(learningConfig.fluency.focusCount);

    await click(buttonByText("Back to the test page"));
    expect(host.querySelectorAll(".test-history__row")).toHaveLength(1);
    expect(host.textContent).toContain("First test");
    await click(buttonByText("Start the test"));
    await runTest((q) => q.answer);
    await click(buttonByText("Back to the test page"));
    expect(host.querySelectorAll(".test-history__row")).toHaveLength(2);
    expect(host.textContent).toMatch(/Up \d+ since the last test/);
  });

  it("keys 1-4 choose, and a quit test resumes on the same question", async () => {
    await mount();
    await click(buttonByText("Start the test"));
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "2" })); });
    expect(host.querySelectorAll('.test-option[aria-checked="true"]')).toHaveLength(1);
    expect(host.querySelectorAll(".test-option")[1].getAttribute("aria-checked")).toBe("true");
    const before = current();
    await click(buttonByText("Save and quit for now"));
    expect(host.textContent).toContain("Continue the test");
    await click(buttonByText("Continue the test"));
    expect(current().q.id).toBe(before.q.id);
    expect(host.querySelector<HTMLButtonElement>(".test-next")?.disabled).toBe(true);
  });

  it("every option and action is a real button (tap target class) and the progress bar is labelled", async () => {
    await mount();
    await click(buttonByText("Start the test"));
    expect(host.querySelector("progress[aria-label]")).toBeTruthy();
    expect(host.querySelectorAll(".test-option").length).toBeGreaterThanOrEqual(2);
    expect(host.innerHTML).not.toContain("style=");
  });
});
