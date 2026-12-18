import { describe, expect, it } from "vitest";
import { articleFor } from "../../src/content/generators/context";
import type { Language } from "../../src/content/types";

/* The built content JSON is key-sorted (acc before nom), so the citation form must come from the declared order. */
const german = {
  features: {
    gender: { values: ["m", "f", "n"], appliesTo: ["noun"], display: "article" },
    case: { values: ["nom", "acc", "dat", "gen"], appliesTo: ["noun", "article"] },
  },
  articles: {
    definite: {
      m: { acc: "den", dat: "dem", gen: "des", nom: "der" },
      f: { acc: "die", dat: "der", gen: "der", nom: "die" },
    },
  },
} as unknown as Language;

describe("articleFor", () => {
  it("uses the first declared case, not the first key", () => {
    expect(articleFor(german, "m")).toBe("der");
    expect(articleFor(german, "f")).toBe("die");
  });

  it("returns a plain string article unchanged", () => {
    const dutch = { features: {}, articles: { definite: { neuter: "het" } } } as unknown as Language;
    expect(articleFor(dutch, "neuter")).toBe("het");
  });

  it("returns null for an unknown value", () => {
    expect(articleFor(german, "x")).toBeNull();
    expect(articleFor(german, undefined)).toBeNull();
  });
});
