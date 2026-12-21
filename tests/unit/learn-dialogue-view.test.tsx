import { act, createElement } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LanguageBundle } from "../../src/content/types";
import type { DialogueCard, LearnItem } from "../../src/learning/learn";
import { DialogueView, sideOf, speakerLabel } from "../../src/pages/play/learn/LearnDialogue";
import { LearnFlow } from "../../src/pages/play/learn/LearnFlow";
import type { LessonRef } from "../../src/pages/play/learn/learnRefs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
afterEach(() => {
  roots.forEach((r) => act(() => r.unmount()));
  roots.length = 0;
  document.body.innerHTML = "";
});

const card: DialogueCard = {
  kind: "dialogue",
  dialogueId: "t.dlg.cafe",
  title: { en: "Coffee" },
  cast: ["waiter", "you"],
  lines: [
    { who: "waiter", text: "Goedemiddag!", translation: { en: "Good afternoon!", fr: "Bonjour !" } },
    { who: "you", text: "Een koffie, alstublieft.", translation: { en: "A coffee, please." } },
    { who: "waiter", text: "Met suiker?", translation: { en: "With sugar?" } },
  ],
};
const question: LearnItem = {
  kind: "check", type: "comprehension", dialogueId: "t.dlg.cafe", prompt: { en: "What does the customer order?" },
  options: ["koffie", "thee", "bier"], answer: 0,
};

const bundle = (): LanguageBundle => ({
  language: { code: "nl", name: { en: "Dutch" }, script: "latin", tts: {}, features: {}, articles: {} },
  lexicon: [], grammar: [], curriculum: { units: [] }, dialogues: [],
});
const lesson: LessonRef = { n: 2, title: { en: "Coffee" }, goal: { en: "Order a drink" } };

function render(make: () => ReactElement): HTMLElement {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(make()));
  return host;
}
const buttonWith = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(text)) ?? null;
function click(el: Element | null): void {
  if (!el) throw new Error("expected a button on screen");
  act(() => (el as HTMLElement).click());
}

describe("DialogueView", () => {
  it("renders one row per line with the speaker label; the learner ('you') is on the right, others on the left", () => {
    const host = render(() => createElement(DialogueView, { lang: "en", card, onListen: vi.fn(), onNext: vi.fn() }));
    const rows = host.querySelectorAll(".dlg__line");
    expect(rows).toHaveLength(3);
    expect(rows[0].className).toContain("dlg__line--left");
    expect(rows[1].className).toContain("dlg__line--right");
    expect(rows[2].className).toContain("dlg__line--left");
    expect(host.textContent).toContain("Waiter");
    expect(host.textContent).toContain("Een koffie, alstublieft.");
  });

  it("without a 'you' in the cast, alternates left and right by cast order", () => {
    const noYou: DialogueCard = { ...card, cast: ["waiter", "baker"], lines: [
      { who: "waiter", text: "Hallo.", translation: { en: "Hello." } },
      { who: "baker", text: "Dag.", translation: { en: "Hi." } },
      { who: "waiter", text: "Goedemorgen.", translation: { en: "Good morning." } },
    ] };
    const host = render(() => createElement(DialogueView, { lang: "en", card: noYou, onListen: vi.fn(), onNext: vi.fn() }));
    const rows = host.querySelectorAll(".dlg__line");
    expect(rows[0].className).toContain("dlg__line--left");
    expect(rows[1].className).toContain("dlg__line--right");
    expect(rows[2].className).toContain("dlg__line--left");
  });

  it("sideOf puts only the 'you' cast id on the right when it is in the cast", () => {
    expect(sideOf(["waiter", "you"], "you")).toBe("right");
    expect(sideOf(["waiter", "you"], "waiter")).toBe("left");
    expect(sideOf(["you", "waiter"], "you")).toBe("right");
  });

  it("hides translations until 'Show translation' is pressed, then reveals that line's translation", () => {
    const host = render(() => createElement(DialogueView, { lang: "en", card, onListen: vi.fn(), onNext: vi.fn() }));
    expect(host.textContent).not.toContain("Good afternoon!");
    const toggle = host.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toContain("Show translation");
    click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.textContent).toContain("Hide translation");
    expect(toggle.textContent).not.toContain("Show translation");
    expect(host.textContent).toContain("Good afternoon!");
    expect(host.textContent).not.toContain("A coffee, please.");
    click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toContain("Show translation");
    expect(host.textContent).not.toContain("Good afternoon!");
  });

  it("uses the UI language for translations, falling back to English", () => {
    const host = render(() => createElement(DialogueView, { lang: "fr", card, onListen: vi.fn(), onNext: vi.fn() }));
    click(host.querySelector<HTMLButtonElement>("button[aria-expanded]"));
    expect(host.textContent).toContain("Bonjour !");
    click(host.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")[1]);
    expect(host.textContent).toContain("A coffee, please.");
  });

  it("Listen speaks that line; Next is the single primary action", () => {
    const onListen = vi.fn();
    const onNext = vi.fn();
    const host = render(() => createElement(DialogueView, { lang: "en", card, onListen, onNext }));
    click(host.querySelector('[aria-label="Listen to line 2"]'));
    expect(onListen).toHaveBeenCalledWith("Een koffie, alstublieft.");
    click(buttonWith(host, "Next"));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("maps speaker ids to labels in the UI language", () => {
    expect(speakerLabel("waiter", "en")).toBe("Waiter");
    expect(speakerLabel("waiter", "fr")).toBe("Serveur");
    expect(speakerLabel("you", "nl")).toBe("Jij");
  });

  it("shows an unknown speaker id capitalised", () => {
    expect(speakerLabel("zebra", "de")).toBe("Zebra");
  });

  it("labels the rows in the UI language", () => {
    const host = render(() => createElement(DialogueView, { lang: "fr", card, onListen: vi.fn(), onNext: vi.fn() }));
    expect(host.textContent).toContain("Serveur");
    expect(host.textContent).not.toContain("Waiter");
  });
});

describe("Learn flow with a dialogue", () => {
  it("start card shows the unit goal and the question count; the dialogue then the question; no concept result is reported", () => {
    const onDone = vi.fn();
    const host = render(() => createElement(LearnFlow, { lang: "en", lesson, items: [card, question], source: bundle(), target: bundle(), onDone }));
    expect(host.textContent).toContain("Goal: Order a drink");
    expect(host.textContent).toContain("You'll read a short conversation and answer 1 question.");
    click(buttonWith(host, "Start"));

    expect(host.textContent).toContain("Goedemiddag!");
    click(buttonWith(host, "Next"));

    expect(host.textContent).toContain("What does the customer order?");
    click(buttonWith(host, "koffie"));
    expect(host.textContent).toContain("Yes — koffie");
    click(buttonWith(host, "Continue"));

    expect(onDone).toHaveBeenCalledWith({ shown: [], checks: [] });
  });
});
