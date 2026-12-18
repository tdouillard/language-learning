import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminView } from "../../src/pages/admin/AdminView";
import { summarize } from "../../src/pages/admin/summary";
import { GAMES } from "../../src/games/registry";
import { DEFAULT_FLAGS, type Flags } from "../../src/services/settings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roots: { unmount(): void }[] = [];
const hosts: HTMLElement[] = [];
afterEach(() => { roots.forEach((r) => act(() => r.unmount())); roots.length = 0; hosts.forEach((h) => h.remove()); hosts.length = 0; });

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function render(props: Partial<Parameters<typeof AdminView>[0]> = {}) {
  const setFlag = vi.fn(async () => undefined);
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  const root = createRoot(host);
  roots.push(root);
  const flags: Flags = structuredClone(DEFAULT_FLAGS);
  act(() => root.render(createElement(AdminView, {
    lang: "en", isAdmin: true, flags, setFlag, languages: [{ code: "de", name: "German" }, { code: "nl", name: "Dutch" }],
    isBuilt: (id: string) => id === GAMES[0].id, now: () => new Date(2026, 0, 1, 9, 30), ...props,
  })));
  return { host, setFlag };
}

const sw = (host: HTMLElement, flagId: string) => host.querySelector<HTMLButtonElement>(`[data-flag="${flagId}"] [role="switch"]`)!;

describe("AdminView", () => {
  it("shows a no-access state to non-admins, with no switches", () => {
    const { host, setFlag } = render({ isAdmin: false });
    expect(host.querySelector('[role="switch"]')).toBeNull();
    expect(host.textContent).toContain("only for administrators");
    expect(setFlag).not.toHaveBeenCalled();
  });

  it("toggling a feature calls setFlag('features', …) and the switch moves at once", async () => {
    const { host, setFlag } = render();
    expect(sw(host, "feature:translator").getAttribute("aria-checked")).toBe("true");
    await act(async () => { sw(host, "feature:translator").click(); });
    expect(setFlag).toHaveBeenCalledWith("features", { ...DEFAULT_FLAGS.features, translator: false });
    await flush();
    expect(host.textContent).toContain("Last changed in this session at");
  });

  it("toggling a theme, a game and a language use the right keys", async () => {
    const game = GAMES[0];
    const { host, setFlag } = render();
    await act(async () => { sw(host, `theme:${game.theme}`).click(); });
    await act(async () => { sw(host, `game:${game.id}`).click(); });
    await act(async () => { sw(host, "language:de").click(); });
    expect(setFlag).toHaveBeenCalledWith("themes", { [game.theme]: false });
    expect(setFlag).toHaveBeenCalledWith("games", { [game.id]: false });
    expect(setFlag).toHaveBeenCalledWith("languages", { de: false });
  });

  it("shows who last changed a row and when, from the database", () => {
    const flagMeta = {
      features: { updated_by: "me", updated_at: "2026-01-01T08:00:00Z" },
      themes: { updated_by: "abcdef123456", updated_at: "2026-01-02T08:00:00Z" },
      games: { updated_by: null, updated_at: "2026-01-03T08:00:00Z" },
    };
    const { host } = render({ flagMeta, currentUserId: "me" });
    const hint = (id: string) => host.querySelector(`#${id}`)!.parentElement!.textContent!;
    expect(hint("admin-features")).toContain("Last changed by you on");
    expect(hint("admin-themes")).toContain("Last changed by abcdef12 on");
    expect(hint("admin-games")).toContain("Last changed by a removed account on");
    expect(hint("admin-languages")).toContain("No change made");
  });

  it("lists all games and marks built vs not built", () => {
    const { host } = render();
    expect(host.querySelectorAll('[data-flag^="game:"]')).toHaveLength(GAMES.length);
    expect(host.textContent).toContain("Playable");
    expect(host.textContent).toContain("Not built yet");
  });

  it("reports a failed save and rolls the switch back", async () => {
    const { host } = render({ setFlag: vi.fn(async () => { throw new Error("denied"); }) });
    await act(async () => { sw(host, "feature:test").click(); });
    await flush();
    expect(host.textContent).toContain("Could not save");
    expect(sw(host, "feature:test").getAttribute("aria-checked")).toBe("true");
  });

  it("reset asks first, then writes the defaults for every flag row", async () => {
    const { host, setFlag } = render();
    const button = () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Reset to defaults")!;
    await act(async () => { button().click(); });
    expect(setFlag).not.toHaveBeenCalled();
    const yes = [...host.querySelectorAll("button")].find((b) => b.textContent === "Yes, reset")!;
    await act(async () => { yes.click(); });
    expect(setFlag.mock.calls.map((c) => (c as unknown[])[0]).sort()).toEqual(["features", "games", "languages", "themes"]);
  });
});

describe("summarize", () => {
  it("counts playable games only when built, on, and in an enabled theme", () => {
    const first = GAMES[0];
    const built = (id: string) => id === first.id || id === GAMES[1].id;
    expect(summarize(DEFAULT_FLAGS, ["de"], built).gamesPlayable).toBe(2);
    expect(summarize({ ...DEFAULT_FLAGS, games: { [first.id]: false } }, ["de"], built).gamesPlayable).toBe(1);
    expect(summarize({ ...DEFAULT_FLAGS, themes: { [first.theme]: false } }, ["de"], built).gamesPlayable).toBe(
      [first, GAMES[1]].filter((g) => g.theme !== first.theme).length,
    );
    const s = summarize({ ...DEFAULT_FLAGS, languages: { de: false } }, ["de", "nl"], built);
    expect([s.languagesOn, s.languagesTotal, s.gamesTotal]).toEqual([1, 2, GAMES.length]);
  });
});
