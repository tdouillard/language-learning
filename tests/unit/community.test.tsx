import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommunityView } from "../../src/pages/community/CommunityView";
import { orderCards } from "../../src/pages/community/order";
import type { CommunityStats } from "../../src/services/schemas";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roots: { unmount(): void }[] = [];
const hosts: HTMLElement[] = [];
afterEach(() => { roots.forEach((r) => act(() => r.unmount())); roots.length = 0; hosts.forEach((h) => h.remove()); hosts.length = 0; });

const card = (display_name: string, words_learned: number) => ({
  display_name, languages: ["de"], words_learned, recent_achievements: ["first-words"],
});
const STATS: CommunityStats = {
  players: 4, sessions_total: 40, sessions_week: 9, words_learned_week: 321,
  languages: [{ lang: "nl", learners: 1 }, { lang: "de", learners: 3 }],
  cards: [card("Zoë", 999), card("anna", 5), card("Mira", 777), card("Bob", 1)],
};

function render(props: Partial<Parameters<typeof CommunityView>[0]> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  const root = createRoot(host);
  roots.push(root);
  const onOpenSettings = vi.fn();
  act(() => root.render(createElement(CommunityView, { lang: "en", enabled: true, stats: STATS, onOpenSettings, ...props })));
  return { host, onOpenSettings };
}
const names = (host: HTMLElement) => [...host.querySelectorAll(".community-card h3")].map((n) => n.textContent);

describe("CommunityView", () => {
  it("shows togetherness counters", () => {
    const { host } = render();
    expect(host.textContent).toContain("Together we learned 321 words this week");
    expect(host.textContent).toContain("9 practice sessions this week");
  });

  it("orders cards alphabetically by default, ignoring case", () => {
    expect(names(render().host)).toEqual(["anna", "Bob", "Mira", "Zoë"]);
  });

  it("the shuffle is stable and is a permutation, and the toggle switches back", () => {
    const { host } = render();
    const shuffle = [...host.querySelectorAll("button")].find((b) => b.textContent === "Shuffled")!;
    act(() => shuffle.click());
    const first = names(host);
    expect([...first].sort()).toEqual(["Bob", "Mira", "Zoë", "anna"].sort());
    expect(orderCards(STATS.cards, "shuffle", "en").map((c) => c.display_name)).toEqual(first);
    const alpha = [...host.querySelectorAll("button")].find((b) => b.textContent === "A to Z")!;
    act(() => alpha.click());
    expect(names(host)).toEqual(["anna", "Bob", "Mira", "Zoë"]);
  });

  it("has no ranking semantics: no ordinals, positions, scores or per-player numbers", () => {
    const { host } = render();
    const gallery = host.querySelector("#community-gallery")!.closest("section")!;
    const text = gallery.textContent ?? "";
    expect(text).not.toMatch(/\b\d+(st|nd|rd|th)\b|#\s?\d|\brank|leaderboard|\btop\b|\bbest\b|\bwinner/i);
    expect(text).not.toMatch(/999|777/); // words_learned stays out of the cards
    expect(gallery.querySelector("ol")).toBeNull();
    expect(host.querySelector("ol")).toBeNull();
    const counters = host.querySelector(".community-counters")?.textContent ?? "";
    expect(counters).not.toMatch(/\brank|leaderboard|\btop\b/i);
  });

  it("lists languages alphabetically (not by popularity) with a progress bar and a text share", () => {
    const { host } = render();
    const rows = [...host.querySelectorAll(".community-langs__row")];
    expect(rows.map((r) => r.querySelector("span")?.textContent)).toEqual(["German", "Dutch"]);
    expect(rows[0].querySelector("progress")).not.toBeNull();
    expect(rows[0].textContent).toContain("% of learners");
  });

  it("explains what is shared and links to Settings", () => {
    const { host, onOpenSettings } = render();
    expect(host.textContent).toContain("Never your email");
    const open = [...host.querySelectorAll("button")].find((b) => b.textContent === "Open Settings")!;
    act(() => open.click());
    expect(onOpenSettings).toHaveBeenCalledOnce();
  });

  it("friendly empty state when nobody opted in", () => {
    const { host } = render({ stats: { ...STATS, cards: [] } });
    expect(host.textContent).toContain("Nobody has joined the gallery yet");
    expect(host.querySelector(".community-card")).toBeNull();
  });

  it("is hidden entirely when the dashboard flag is off", () => {
    const { host } = render({ enabled: false });
    expect(host.textContent).toContain("switched off");
    expect(host.querySelector(".community-card, .community-counters, button")).toBeNull();
  });
});
