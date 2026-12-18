import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { readFileSync } from "node:fs";
import { TranslatorSchema } from "../../src/content/schemas";
import { createContentLoader } from "../../src/content/loader";
import { languagesOf, modelsOf, planRoute, targetsFrom } from "../../src/translator/pivot";
import { isWorkerRequest, isWorkerResponse } from "../../src/translator/protocol";
import { lexiconLookup } from "../../src/translator/lookup";
import { approxDownloadMb, hasConsent, saveConsent } from "../../src/translator/registry";
import { tokenize } from "../../src/translator/tokenize";

const registry = TranslatorSchema.parse(parse(readFileSync("content/translator.yaml", "utf8")));

describe("registry", () => {
  it("content/translator.yaml matches the schema", () => {
    expect(Object.keys(registry.models).sort()).toEqual(["de-en", "en-de", "en-nl", "nl-en"]);
    expect(registry.pivot).toBe("en");
  });

  it("loads through the content loader", async () => {
    const files: Record<string, unknown> = {
      "/c/index.json": { hash: "h", concepts: "c.json", translator: "translator.json", languages: [] },
      "/c/translator.json?v=h": registry,
    };
    const loader = createContentLoader({
      baseUrl: "/c/",
      fetcher: async (u) => ({ ok: u in files, status: 200, json: async () => files[u] }),
    });
    expect(await loader.translator()).toEqual(registry);
  });

  it("estimates the download and persists consent", () => {
    const route = planRoute(registry, "de", "nl");
    if (!route.ok) throw new Error("no route");
    expect(approxDownloadMb(route.hops)).toBe(2 * approxDownloadMb([route.hops[0]]));
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(hasConsent(store)).toBe(false);
    saveConsent(store);
    expect(hasConsent(store)).toBe(true);
  });
});

describe("pivot planning", () => {
  it("uses a direct model", () => {
    expect(planRoute(registry, "en", "de")).toEqual({
      ok: true,
      hops: [{ src: "en", tgt: "de", model: "Xenova/opus-mt-en-de" }],
    });
  });

  it("pivots de<->nl through en", () => {
    const r = planRoute(registry, "de", "nl");
    expect(r.ok && r.hops.map((h) => `${h.src}>${h.tgt}`)).toEqual(["de>en", "en>nl"]);
    const back = planRoute(registry, "nl", "de");
    expect(back.ok && back.hops.length).toBe(2);
  });

  it("rejects same language and unknown pairs", () => {
    expect(planRoute(registry, "de", "de")).toEqual({ ok: false, reason: "same-language" });
    expect(planRoute(registry, "de", "fr")).toEqual({ ok: false, reason: "no-route" });
    expect(planRoute({ models: registry.models }, "de", "nl")).toEqual({ ok: false, reason: "no-route" });
  });

  it("lists languages and targets", () => {
    expect(languagesOf(registry)).toEqual(["de", "en", "nl"]);
    expect(targetsFrom(registry, "de")).toEqual(["en", "nl"]);
    expect(modelsOf([{ src: "a", tgt: "b", model: "m" }, { src: "b", tgt: "c", model: "m" }])).toEqual(["m"]);
  });
});

describe("protocol", () => {
  it("guards messages", () => {
    expect(isWorkerRequest({ type: "translate", id: 1, model: "m", text: "hi" })).toBe(true);
    expect(isWorkerResponse({ type: "result", id: 1, text: "x" })).toBe(true);
    expect(isWorkerResponse({ type: "nope", id: 1 })).toBe(false);
    expect(isWorkerRequest(null)).toBe(false);
  });
});

describe("tokenize", () => {
  it("separates words from punctuation and keeps the text intact", () => {
    const text = "Ich möchte einen Apfel, bitte!";
    const toks = tokenize(text);
    expect(toks.map((t) => t.text).join("")).toBe(text);
    expect(toks.filter((t) => t.word).map((t) => t.text)).toEqual(["Ich", "möchte", "einen", "Apfel", "bitte"]);
  });

  it("keeps inner apostrophes/hyphens but drops trailing ones", () => {
    expect(tokenize("l'été -- well-known- ").filter((t) => t.word).map((t) => t.text)).toEqual(["l'été", "well-known"]);
  });

  it("handles empty input", () => expect(tokenize("")).toEqual([]));
});

describe("lexiconLookup", () => {
  const lookup = lexiconLookup(
    [{ concept: "food.apple", lemma: "Apfel", features: { gender: "m" }, forms: { plural: "Äpfel" }, examples: [] }],
    () => "der",
  );
  it("finds lemma and forms case-insensitively", () => {
    expect(lookup("apfel", "de")).toMatchObject({ lemma: "Apfel", gender: "m", article: "der" });
    expect(lookup("Äpfel", "de")?.concept).toBe("food.apple");
    expect(lookup("Birne", "de")).toBeNull();
  });
});
