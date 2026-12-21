// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "../../src/i18n";
import type { MessageKey, UiLang } from "../../src/i18n";
import { loadContent } from "../../tools/content/load";

/* Real Dutch content: every dialogue is taught by one lesson, every grammar point by at least one, the unlock chain is one line, and every unit says what you can do. */

const content = loadContent(path.resolve(__dirname, "../../content"));
const nl = content.languages.nl;
const units = nl.curriculum?.units ?? [];
const lessons = units.flatMap((u) => u.lessons);
const UI_LANGS: UiLang[] = ["en", "fr", "de", "nl"];

describe("nl curriculum", () => {
  it("references every nl dialogue from exactly one lesson", () => {
    for (const d of nl.dialogues.map((x) => x.value)) {
      const refs = lessons.filter((l) => l.dialogue === d.id).length;
      expect(refs, d.id).toBe(1);
    }
    const known = new Set(nl.dialogues.map((x) => x.value.id));
    for (const l of lessons) if (l.dialogue !== undefined) expect(known.has(l.dialogue), l.id).toBe(true);
  });

  it("teaches every nl grammar point in at least one lesson", () => {
    const used = new Set(lessons.flatMap((l) => l.grammar));
    for (const g of nl.grammar.map((x) => x.value)) expect(used.has(g.id), g.id).toBe(true);
  });

  it("chains the lessons linearly: one start, and each lesson unlocks after the one before it in file order", () => {
    expect(lessons.filter((l) => l.unlock.after === null).map((l) => l.id)).toEqual([lessons[0].id]);
    lessons.slice(1).forEach((l, i) => expect(l.unlock.after, l.id).toBe(lessons[i].id));
  });

  it("gives every nl unit a goal", () => {
    for (const u of units) expect(u.goal, u.id).toBeDefined();
  });

  it("labels every dialogue speaker in all four UI languages", () => {
    const casts = new Set(nl.dialogues.flatMap((d) => d.value.cast));
    for (const id of casts) for (const lang of UI_LANGS) {
      const key = `play.learn.cast.${id}`;
      expect(t(key as MessageKey, lang), `${lang}:${id}`).not.toBe(key);
    }
  });
});
