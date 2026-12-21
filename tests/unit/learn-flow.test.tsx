import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LanguageBundle } from "../../src/content/types";
import type { LearnItem } from "../../src/learning/learn";
import { LearnFlow } from "../../src/pages/play/learn/LearnFlow";
import type { LessonRef } from "../../src/pages/play/learn/learnRefs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
afterEach(() => {
  roots.forEach((r) => act(() => r.unmount()));
  roots.length = 0;
  document.body.innerHTML = "";
});

const source: LanguageBundle = {
  language: { code: "en", name: { en: "English" }, script: "latin", tts: {}, features: {}, articles: {} },
  lexicon: [{ concept: "food.apple", lemma: "apple", features: {}, forms: {}, examples: [] }],
  grammar: [],
  dialogues: [],
  curriculum: { units: [] },
};
const lesson: LessonRef = { n: 1, title: { en: "Food" } };
const items: LearnItem[] = [
  { kind: "word", conceptId: "food.apple", lemma: "appel", display: "de appel" },
  { kind: "rule", grammarId: "nl.gender.basic", skill: "gender", explain: { en: "Dutch nouns take de or het." }, examples: ["de appel"] },
  { kind: "check", type: "article", conceptId: "food.apple", lemma: "appel", options: ["de", "het"], answer: 0 },
];

/* Dutch target: its articles (de, het) decide the rule chip classes. */
const dutch: LanguageBundle = {
  ...source,
  language: { code: "nl", name: { en: "Dutch" }, script: "latin", tts: {}, features: {}, articles: { definite: { common: "de", neuter: "het" } } } as unknown as LanguageBundle["language"],
};
/* German target: case tables, so the nominative forms der / die / das are the articles. */
const german: LanguageBundle = {
  ...source,
  language: {
    code: "de", name: { en: "German" }, script: "latin", tts: {}, features: {},
    articles: { definite: { m: { nom: "der", acc: "den" }, f: { nom: "die", acc: "die" }, n: { nom: "das", acc: "das" } } },
  } as unknown as LanguageBundle["language"],
};
const germanRule: LearnItem = { kind: "rule", grammarId: "de.gender", skill: "gender", explain: { en: "Nouns take der, die or das." }, examples: ["der Apfel", "das Brot"] };

function mount(onDone = vi.fn(), target: LanguageBundle = dutch, learnItems: LearnItem[] = items) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(createElement(LearnFlow, { lang: "en", lesson, items: learnItems, source, target, onDone })));
  return { host, onDone };
}

const button = (host: HTMLElement, label: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) ?? null;
const option = (host: HTMLElement, label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>(".learn__opt")].find((b) => b.textContent?.startsWith(label)) ?? null;
function click(el: Element | null): void {
  if (!el) throw new Error("expected a button on screen");
  act(() => (el as HTMLElement).click());
}

describe("Learn flow", () => {
  it("shows the start card, then word, rule and check; a wrong answer is explained and Continue finishes", () => {
    const { host, onDone } = mount();
    expect(host.textContent).toContain("Lesson 1");
    expect(host.textContent).toContain("You'll learn 1 word and 1 rule.");
    click(button(host, "Start"));

    expect(host.textContent).toContain("de appel");
    expect(host.textContent).toContain("apple");
    expect(host.querySelector(".learn__listen")).toBeNull(); // no recording for this word: no Listen button
    click(button(host, "Next"));

    expect(host.textContent).toContain("Dutch nouns take de or het.");
    expect(host.textContent).toContain("de appel");
    click(button(host, "Next"));

    expect(host.textContent).toContain("Which article? … appel");
    expect(button(host, "Continue")).toBeNull(); // Continue appears once the question is answered
    click(option(host, "het"));
    expect(host.textContent).toContain("It's de appel");
    expect(host.querySelector(".learn__opt.is-bad")?.textContent).toContain("het");
    click(button(host, "Continue"));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({
      shown: ["food.apple"],
      checks: [{ itemId: "food.apple#learn-article", correct: false, ms: expect.any(Number) }],
    });
  });

  it("a right answer is confirmed and only the first answer counts", () => {
    const { host, onDone } = mount();
    click(button(host, "Start"));
    click(button(host, "Next"));
    click(button(host, "Next"));
    click(option(host, "de"));
    click(option(host, "het"));
    expect(host.textContent).toContain("Yes — de appel");
    expect(host.querySelector(".learn__opt.is-bad")).toBeNull();
    click(button(host, "Continue"));
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ checks: [expect.objectContaining({ correct: true })] }));
    expect(onDone.mock.calls[0][0].checks).toHaveLength(1);
  });

  it("skip on the start card finishes the step with an empty outcome", () => {
    const { host, onDone } = mount();
    click(button(host, "Skip"));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ shown: [], checks: [] });
  });

  it("colours a German rule card's der and das chips with different article classes", () => {
    const { host } = mount(vi.fn(), german, [germanRule]);
    click(button(host, "Start"));
    const [apple, bread] = [...host.querySelectorAll<HTMLElement>(".learn__chip")];
    expect(apple?.className).toContain("learn__chip--art0"); // der
    expect(bread?.className).toContain("learn__chip--art2"); // das
    expect(apple?.className).not.toBe(bread?.className);
    expect(host.querySelector(".learn__legend")?.textContent).toBe("Borders: solid = der · dotted = das");
  });
});
