import type { ChoiceItem, ClozeItem, GameItem, ListenChooseItem, SequenceItem } from "../../games/types";
import cfg from "./generators.config.json";
import { itemId, placeAnswer, sample } from "./context";
import type { GenContext } from "./context";
import type { Dialogue, Localized } from "../types";

/* Items generated from a dialogue lesson's own lines and questions. Each item is attributed to one of the
   dialogue's concepts (round-robin), so results update real cards; a concept-less dialogue uses its own id. */

export type DialogueGen = (ctx: GenContext, d: Dialogue, limit: number) => GameItem[];

const cardOf = (d: Dialogue, i: number): string => (d.concepts.length ? d.concepts[i % d.concepts.length] : d.id);
const words = (text: string): string[] => text.split(/\s+/).filter(Boolean);
const PURE_WORD = /^\p{L}+$/u;
const pick = (l: Localized, lang: string | undefined): string => (lang ? l[lang as keyof Localized] : undefined) ?? l.en;

/** sequence: a line of 3..8 words, shown shuffled; the tokens are in the spoken order. */
export function dialogueSequence(_ctx: GenContext, d: Dialogue, limit: number): SequenceItem[] {
  const out: SequenceItem[] = [];
  d.lines.forEach((line, li) => {
    const tokens = words(line.text);
    if (out.length >= limit || tokens.length < cfg.dialogueMinWords || tokens.length > cfg.dialogueMaxWords) return;
    out.push({ shape: "sequence", id: itemId(cardOf(d, li), `dlg-order-${li}`), tokens });
  });
  return out;
}

/** cloze: blank one plain word (letters only, long enough); the other options are words from the same dialogue. */
export function dialogueCloze(ctx: GenContext, d: Dialogue, limit: number): ClozeItem[] {
  const pool = [...new Set(d.lines.flatMap((l) => words(l.text)).filter((w) => PURE_WORD.test(w)))];
  const out: ClozeItem[] = [];
  d.lines.forEach((line, li) => {
    if (out.length >= limit) return;
    const tokens = words(line.text);
    const slots = tokens.flatMap((t, i) => (PURE_WORD.test(t) && t.length >= cfg.dialogueClozeMinLetters ? [i] : []));
    const at = slots[Math.floor(ctx.rng() * slots.length)];
    if (at === undefined) return;
    const word = tokens[at];
    const wrong = sample(pool, cfg.clozeOptions - 1, ctx.rng, (w) => w.toLowerCase() === word.toLowerCase());
    if (wrong.length < cfg.clozeOptions - 1) return;
    const { options, answer } = placeAnswer(word, wrong, ctx.rng);
    out.push({
      shape: "cloze", id: itemId(cardOf(d, li), `dlg-cloze-${li}`),
      before: at > 0 ? `${tokens.slice(0, at).join(" ")} ` : "",
      after: at < tokens.length - 1 ? ` ${tokens.slice(at + 1).join(" ")}` : "",
      options, answer,
    });
  });
  return out;
}

/** listen-choose: hear a line, pick it among the dialogue's other lines. */
export function dialogueListen(ctx: GenContext, d: Dialogue, limit: number): ListenChooseItem[] {
  const texts = [...new Set(d.lines.map((l) => l.text))];
  const out: ListenChooseItem[] = [];
  d.lines.forEach((line, li) => {
    if (out.length >= limit) return;
    const wrong = sample(texts, cfg.listenOptions - 1, ctx.rng, (t) => t === line.text);
    if (wrong.length < cfg.listenOptions - 1) return;
    const { options, answer } = placeAnswer({ label: line.text }, wrong.map((label) => ({ label })), ctx.rng);
    out.push({ shape: "listen-choose", id: itemId(cardOf(d, li), `dlg-listen-${li}`), text: line.text, options, answer });
  });
  return out;
}

/** choice: a comprehension question; its options are shuffled, the correct one follows the question's `answer`. */
export function dialogueComprehension(ctx: GenContext, d: Dialogue, limit: number): ChoiceItem[] {
  const out: ChoiceItem[] = [];
  d.questions.forEach((q, qi) => {
    if (out.length >= limit) return;
    const others = q.options.filter((_, i) => i !== q.answer);
    const { options, answer } = placeAnswer(q.options[q.answer], others, ctx.rng);
    out.push({ shape: "choice", id: itemId(cardOf(d, qi), `dlg-question-${qi}`), prompt: pick(q.prompt, ctx.uiLang), options, answer });
  });
  return out;
}
