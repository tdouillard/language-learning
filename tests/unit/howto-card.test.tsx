import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameMeta, ItemShape } from "../../src/games/types";
import { ITEM_SHAPES } from "../../src/games/types";
import { IntroCard } from "../../src/pages/play/Cards";
import { SHAPE_ART } from "../../src/pages/play/howto/shapes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
afterEach(() => {
  roots.forEach((r) => act(() => r.unmount()));
  roots.length = 0;
  document.body.innerHTML = "";
});

const meta = (itemShape: ItemShape) =>
  ({ id: "suspect-lineup", titleKey: "games.suspect-lineup.title", itemShape }) as GameMeta;

function mount(itemShape: ItemShape, reducedMotion = false) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(createElement(IntroCard, { lang: "en", meta: meta(itemShape), index: 0, total: 3, reducedMotion, onGo: vi.fn() })));
  return host;
}

describe("how-to card illustration", () => {
  it("has an illustration for every item shape", () => {
    expect(Object.keys(SHAPE_ART).sort()).toEqual([...ITEM_SHAPES].sort());
  });

  it.each(["pair", "error-spot", "sequence"] as const)("renders the %s illustration, hidden from assistive tech", (shape) => {
    const host = mount(shape);
    const art = host.querySelector(`.howto-art--${shape}`);
    expect(art).not.toBeNull();
    expect(art?.getAttribute("aria-hidden")).toBe("true");
    expect(art?.classList.contains("howto-art--still")).toBe(false);
  });

  it("shows the end frame at once when still", () => {
    const host = mount("choice", true);
    expect(host.querySelector(".howto-art--choice")?.classList.contains("howto-art--still")).toBe(true);
  });

  it("draws different illustrations for different shapes", () => {
    const html = (shape: ItemShape) => {
      const host = mount(shape);
      return host.querySelector(".howto-art")?.innerHTML ?? "";
    };
    expect(html("pair")).not.toBe(html("spell"));
    expect(html("categorize")).not.toBe(html("cloze"));
  });

  it("keeps the how-to sentence and the muted note under it", () => {
    const host = mount("error-spot");
    expect(host.textContent).toContain("Uses words you've already learned");
    expect(host.querySelector(".pb-muted.pb-small")?.textContent).toBe("Uses words you've already learned");
  });
});
