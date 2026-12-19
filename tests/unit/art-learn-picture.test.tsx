import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LearnPicture } from "../../src/pages/play/learn/LearnPicture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
afterEach(() => {
  roots.forEach((r) => act(() => r.unmount()));
  roots.length = 0;
  document.body.innerHTML = "";
});

function render(image: string | undefined, label: string): HTMLElement {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(createElement(LearnPicture, { image, label })));
  return host;
}

describe("LearnPicture", () => {
  it("draws a non-food concept (animal/dog) as an accessible SVG of pixel rects", () => {
    const svg = render("animal/dog", "dog").querySelector("svg");
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe("dog");
    expect(svg?.getAttribute("viewBox")).toBe("0 0 16 16");
    expect(svg?.querySelectorAll("rect").length).toBeGreaterThan(20);
  });

  it("still draws the kitchen food sprites through the registry", () => {
    const svg = render("food/apple", "apple").querySelector("svg");
    expect(svg?.querySelectorAll("rect").length).toBeGreaterThan(40);
  });

  it("renders nothing for a concept without a sprite", () => {
    expect(render(undefined, "x").innerHTML).toBe("");
    expect(render("verb/be", "be").innerHTML).toBe("");
  });
});
