import { afterEach, describe, expect, it, vi } from "vitest";
import type { AudioPlayer, AudioSource } from "../../src/games/engine/audio";
import { Captions } from "../../src/games/themes/_shared/captions";

const player = (source: AudioSource): AudioPlayer => ({
  play: vi.fn(async () => source), stop: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn(),
});
const region = () => document.querySelector("[data-game-captions]");

afterEach(() => { document.body.innerHTML = ""; });

describe("Captions (text alternative for audio cues)", () => {
  it("creates one polite live region and removes it on destroy", () => {
    const c = new Captions();
    expect(region()?.getAttribute("aria-live")).toBe("polite");
    expect(region()?.getAttribute("role")).toBe("status");
    c.destroy();
    expect(region()).toBeNull();
  });

  it("stays quiet when sound plays", async () => {
    const c = new Captions();
    await c.speak(player("speech"), { text: "Apfel", lang: "de" });
    expect(c.silent).toBe(false);
    expect(region()?.textContent).toBe("");
  });

  it("flags silence and announces the word when audio is off or unavailable", async () => {
    const c = new Captions();
    await c.speak(player("none"), { text: "Apfel", lang: "de" });
    expect(c.silent).toBe(true);
    expect(region()?.textContent).toContain("Apfel");
    c.reset();
    expect(c.silent).toBe(false);
  });

  it("announces correct and wrong outcomes as text", () => {
    const c = new Captions();
    c.outcome(true);
    expect(region()?.textContent).toBe("Correct");
    c.outcome(false, "Brot");
    expect(region()?.textContent).toContain("Brot");
    c.outcome(false);
    expect(region()?.textContent).toBe("Wrong");
  });

  it("is a no-op without a document", async () => {
    const c = new Captions(null);
    await c.speak(player("none"), { text: "x", lang: "de" });
    expect(c.silent).toBe(true);
    expect(() => c.outcome(true)).not.toThrow();
  });
});
