import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { SPRITE_SIZE } from "../../src/art/types";
import { SPRITE_KEYS, spriteFor } from "../../src/art/sprites";

const CONCEPTS_DIR = join(process.cwd(), "content", "concepts");
const TRANSPARENT = ".";
const MIN_PIXELS = 10;

/* Every `image:` declared by a concept file (the same files the content validator reads). */
function conceptImages(): string[] {
  return readdirSync(CONCEPTS_DIR)
    .filter((f) => f.endsWith(".yaml"))
    .flatMap((f) => (parse(readFileSync(join(CONCEPTS_DIR, f), "utf8")) as { image?: string }[]).flatMap((c) => (c.image ? [c.image] : [])));
}

describe("sprite registry", () => {
  it("resolves every concept image in content/concepts to a sprite", () => {
    const images = conceptImages();
    expect(images.length).toBeGreaterThan(0);
    expect(new Set(images).size).toBe(images.length);
    for (const image of images) expect(spriteFor(image), image).toBeDefined();
  });

  it("keys are <category>/<name> and include the existing food sprites", () => {
    for (const key of SPRITE_KEYS) expect(key).toMatch(/^[a-z]+\/[a-z0-9]+$/);
    expect(SPRITE_KEYS).toContain("food/apple");
    expect(spriteFor("food/apple")?.rows).toHaveLength(SPRITE_SIZE);
  });

  it("every sprite is 16 rows of 16 chars, only uses legend chars, and draws a shape", () => {
    for (const key of SPRITE_KEYS) {
      const sprite = spriteFor(key);
      expect(sprite, key).toBeDefined();
      if (!sprite) continue;
      expect(sprite.rows, key).toHaveLength(SPRITE_SIZE);
      let pixels = 0;
      for (const row of sprite.rows) {
        expect(row, key).toHaveLength(SPRITE_SIZE);
        for (const ch of row) {
          expect(ch === TRANSPARENT || ch in sprite.legend, `${key}: unknown char ${ch}`).toBe(true);
          if (ch !== TRANSPARENT) pixels += 1;
        }
      }
      expect(pixels, key).toBeGreaterThan(MIN_PIXELS);
      for (const colour of Object.values(sprite.legend)) expect(colour, key).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("returns undefined for unknown, malformed or prototype-named keys", () => {
    expect(spriteFor(undefined)).toBeUndefined();
    expect(spriteFor("")).toBeUndefined();
    expect(spriteFor("dog")).toBeUndefined();
    expect(spriteFor("/dog")).toBeUndefined();
    expect(spriteFor("animal/unicorn")).toBeUndefined();
    expect(spriteFor("unknown/dog")).toBeUndefined();
    expect(spriteFor("animal/constructor")).toBeUndefined();
    expect(spriteFor("constructor/dog")).toBeUndefined();
  });

  it("covers the first-curriculum categories", () => {
    for (const n of ["red", "blue", "green", "yellow", "black", "white", "brown", "grey", "pink", "orange"]) expect(spriteFor(`colour/${n}`)).toBeDefined();
    for (const n of ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]) expect(spriteFor(`number/${n}`)).toBeDefined();
  });
});
