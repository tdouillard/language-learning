import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Language } from "../../src/content/types";
import type { RuleCard } from "../../src/learning/learn";
import { RuleView, articleIndex, declaredArticles } from "../../src/pages/play/learn/LearnViews";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
afterEach(() => {
  roots.forEach((r) => act(() => r.unmount()));
  roots.length = 0;
  document.body.innerHTML = "";
});

/* German shape: case tables. Only the nominative (citation) form counts, so acc "den" does not become a second article. */
const german = { articles: { definite: { m: { nom: "der", acc: "den" }, f: { nom: "die", acc: "die" }, n: { nom: "das", acc: "das" } } } } as unknown as Language;
const card: RuleCard = {
  kind: "rule",
  grammarId: "de.gender",
  skill: "gender",
  explain: { en: "Nouns take der, die or das." },
  examples: ["der Apfel", "das Brot", "Brot"],
};

function mount(articles?: readonly string[], rule: RuleCard = card) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(createElement(RuleView, { lang: "en", card: rule, articles, onNext: vi.fn() })));
  return host;
}
const chips = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>(".learn__chip")];

describe("rule card article chips", () => {
  it("lists the language's declared articles in order", () => {
    expect(declaredArticles(german)).toEqual(["der", "die", "das"]);
    const dutch = { articles: { definite: { common: "de", neuter: "het" } } } as unknown as Language;
    expect(declaredArticles(dutch)).toEqual(["de", "het"]);
  });

  it("finds the leading article of a chip, case-insensitively, and -1 without one", () => {
    const arts = ["der", "die", "das"];
    expect(articleIndex("das Brot", arts)).toBe(2);
    expect(articleIndex("Der Apfel", arts)).toBe(0);
    expect(articleIndex("Brot", arts)).toBe(-1);
  });

  it("gives different articles different classes, and no article class to article-less chips", () => {
    const [apple, bread, bare] = chips(mount(declaredArticles(german)));
    expect(apple?.className).toContain("learn__chip--art0");
    expect(bread?.className).toContain("learn__chip--art2");
    expect(apple?.className).not.toBe(bread?.className);
    expect(bare?.className).toBe("learn__chip");
    expect(bare?.className).not.toMatch(/learn__chip--art/);
  });

  it("explains the cues with a legend built from the articles shown", () => {
    const host = mount(declaredArticles(german));
    const legend = host.querySelector(".learn__legend")?.textContent ?? "";
    expect(legend).toBe("Borders: solid = der · dotted = das");
  });

  it("keeps every chip neutral when the language's articles are not passed in", () => {
    const host = mount();
    expect(chips(host).every((c) => c.className === "learn__chip")).toBe(true);
    expect(host.querySelector(".learn__legend")).toBeNull();
  });

  it("keeps a non-gender rule's chips neutral, with no legend, even when the articles are passed", () => {
    const past: RuleCard = { kind: "rule", grammarId: "nl.past.simple", skill: "conjugation", explain: { en: "Past tense." }, examples: ["das Brot", "de appel"] };
    const host = mount(declaredArticles(german), past);
    expect(chips(host).map((c) => c.className)).toEqual(["learn__chip", "learn__chip"]);
    expect(host.querySelector(".learn__legend")).toBeNull();
  });
});
