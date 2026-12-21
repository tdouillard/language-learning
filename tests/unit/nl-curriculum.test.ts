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

  it("places every a2n- and a2v- concept in exactly one nl lesson", () => {
    const a2 = content.concepts.filter((c) => /^a2[nv]-/.test(path.basename(c.src.file))).map((c) => c.value.id);
    const placed = new Map<string, number>();
    for (const c of lessons.flatMap((l) => l.concepts ?? [])) placed.set(c, (placed.get(c) ?? 0) + 1);
    expect(a2.length).toBeGreaterThan(700);
    for (const id of a2) expect(placed.get(id) ?? 0, id).toBe(1);
  });

  it("gives every lesson at most one A2 grammar point", () => {
    const a2Grammar = new Set(nl.grammar.filter((g) => g.value.cefr === "A2").map((g) => g.value.id));
    for (const l of lessons) expect(l.grammar.filter((g) => a2Grammar.has(g)).length, l.id).toBeLessThanOrEqual(1);
  });

  it("ends each A2 dialogue unit with its dialogue lesson (nl.u9.d1 to d6)", () => {
    const a2Dialogues = units.flatMap((u) => u.lessons.filter((l) => /^nl\.u9\.d[1-6]$/.test(l.id)).map((l) => ({ unit: u, lesson: l })));
    expect(a2Dialogues.length).toBe(6);
    for (const { unit, lesson } of a2Dialogues) expect(unit.lessons.at(-1)?.id, lesson.id).toBe(lesson.id);
  });

  it("puts the A2 band right after nl.u9, before the first B1 unit, with 8 to 12 concepts per word lesson", () => {
    const order = units.map((u) => u.id);
    const band = units.filter((u) => u.cefr === "A2").map((u) => order.indexOf(u.id));
    band.forEach((at, i) => expect(at, `A2 unit #${i}`).toBe(band[0] + i));
    expect(units[band[0]].id).toBe("nl.u9");
    expect(units[band[band.length - 1] + 1].cefr).toBe("B1");
    for (const u of units.filter((x) => x.cefr === "A2")) {
      for (const l of u.lessons.filter((x) => x.concepts)) expect(l.concepts!.length, l.id).toBeGreaterThanOrEqual(8);
      for (const l of u.lessons.filter((x) => x.concepts)) expect(l.concepts!.length, l.id).toBeLessThanOrEqual(12);
    }
  });

  it("labels every dialogue speaker in all four UI languages", () => {
    const casts = new Set(nl.dialogues.flatMap((d) => d.value.cast));
    for (const id of casts) for (const lang of UI_LANGS) {
      const key = `play.learn.cast.${id}`;
      expect(t(key as MessageKey, lang), `${lang}:${id}`).not.toBe(key);
    }
  });
});
