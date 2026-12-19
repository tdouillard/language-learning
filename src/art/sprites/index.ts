import type { Sprite, SpriteSet } from "../types";
import { ANIMAL } from "./animal";
import { BODY } from "./body";
import { COLOUR } from "./colour";
import { FOOD } from "./food";
import { HOME } from "./home";
import { NUMBER } from "./number";

/* Registry of sprite categories. Image keys are "<category>/<name>" (food/apple, animal/dog). */
const CATEGORIES: ReadonlyMap<string, SpriteSet> = new Map<string, SpriteSet>([
  ["food", FOOD],
  ["colour", COLOUR],
  ["number", NUMBER],
  ["animal", ANIMAL],
  ["home", HOME],
  ["body", BODY],
]);

/* Every registered image key, e.g. "animal/dog". */
export const SPRITE_KEYS: readonly string[] = [...CATEGORIES].flatMap(([cat, set]) => Object.keys(set).map((name) => `${cat}/${name}`));

/* The sprite for a concept image key, or undefined (callers then draw no picture). */
export function spriteFor(image?: string): Sprite | undefined {
  const key = image ?? "";
  const at = key.indexOf("/");
  if (at <= 0) return undefined;
  const set = CATEGORIES.get(key.slice(0, at));
  const name = key.slice(at + 1);
  return set && Object.hasOwn(set, name) ? set[name] : undefined;
}
