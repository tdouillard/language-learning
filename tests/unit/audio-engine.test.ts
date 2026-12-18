import { describe, expect, it, vi } from "vitest";
import { createAudioPlayer, fetchClip, pickLocalVoice, resolveAudioUrl } from "../../src/games/engine/audio";

const fakeEl = () => ({ play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), volume: 1 }) as unknown as HTMLAudioElement;

describe("resolveAudioUrl", () => {
  it("anchors relative urls to the base", () => {
    expect(resolveAudioUrl("assets/audio/de/x.ogg", "/learnings/")).toBe("/learnings/assets/audio/de/x.ogg");
    expect(resolveAudioUrl("./assets/a.ogg", "/learnings")).toBe("/learnings/assets/a.ogg");
  });
  it("leaves absolute, rooted and blob urls alone", () => {
    expect(resolveAudioUrl("/learnings/assets/a.ogg", "/x/")).toBe("/learnings/assets/a.ogg");
    expect(resolveAudioUrl("https://e.test/a.ogg", "/x/")).toBe("https://e.test/a.ogg");
    expect(resolveAudioUrl("blob:abc", "/x/")).toBe("blob:abc");
  });
});

describe("fetchClip", () => {
  it("rejects an HTML 200 (SPA fallback for a missing file)", async () => {
    const f = vi.fn().mockResolvedValue(new Response("<html>", { status: 200, headers: { "content-type": "text/html" } }));
    await expect(fetchClip("/a.ogg", f as unknown as typeof fetch)).rejects.toThrow();
  });
  it("accepts audio and rejects 404", async () => {
    const ok = vi.fn().mockResolvedValue(new Response("x", { status: 200, headers: { "content-type": "audio/ogg" } }));
    expect((await fetchClip("/a.ogg", ok as unknown as typeof fetch)).size).toBe(1);
    const nf = vi.fn().mockResolvedValue(new Response("", { status: 404 }));
    await expect(fetchClip("/a.ogg", nf as unknown as typeof fetch)).rejects.toThrow();
  });
});

describe("createAudioPlayer", () => {
  it("plays the file via the resolved url", async () => {
    const loadClip = vi.fn(async (u: string) => `blob:${u}`);
    const createAudio = vi.fn(() => fakeEl());
    const p = createAudioPlayer({}, { base: "/learnings/", loadClip, createAudio, synth: null });
    expect(await p.play({ url: "assets/audio/de/apfel.ogg", lang: "de" })).toBe("file");
    expect(loadClip).toHaveBeenCalledWith("/learnings/assets/audio/de/apfel.ogg");
    expect(createAudio).toHaveBeenCalledWith("blob:/learnings/assets/audio/de/apfel.ogg");
  });

  const synth = (voices: object[]) => ({ getVoices: () => voices, speak: vi.fn(), cancel: vi.fn() }) as unknown as SpeechSynthesis;
  const utter = (t: string) => ({ text: t }) as SpeechSynthesisUtterance;

  it("falls back to a local voice when the clip fails", async () => {
    const s = synth([{ name: "a", lang: "de-DE", localService: true }]);
    const p = createAudioPlayer({}, { loadClip: async () => { throw new Error("404"); }, synth: s, createUtterance: utter });
    expect(await p.play({ url: "x.ogg", text: "Apfel", lang: "de" })).toBe("speech");
  });

  it("never uses a network voice", async () => {
    const s = synth([{ name: "net", lang: "de-DE", localService: false }]);
    const p = createAudioPlayer({}, { loadClip: async () => { throw new Error("x"); }, synth: s, createUtterance: utter });
    expect(await p.play({ url: "x.ogg", text: "Apfel", lang: "de" })).toBe("none");
    expect(pickLocalVoice([{ name: "net", lang: "de-DE", localService: false }], "de")).toBeNull();
  });

  it("a stop during loading cancels the pending play", async () => {
    const createAudio = vi.fn(() => fakeEl());
    let release!: (u: string) => void;
    const loadClip = () => new Promise<string>((r) => { release = r; });
    const p = createAudioPlayer({}, { loadClip, createAudio, synth: null });
    const pending = p.play({ url: "x.ogg", lang: "de" });
    p.stop();
    release("blob:1");
    expect(await pending).toBe("none");
    expect(createAudio).not.toHaveBeenCalled();
  });

  it("is silent when disabled", async () => {
    const p = createAudioPlayer({ enabled: false }, { loadClip: async (u) => u, synth: null });
    expect(await p.play({ url: "x.ogg", lang: "de" })).toBe("none");
  });
});
