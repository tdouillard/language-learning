import type { Dialogue } from "../content/types";
import type { ComprehensionCard, DialogueCard, LearnItem } from "./learn";

/* A dialogue lesson's Learn step: the conversation as one card, then one comprehension check per question. Pure. */

export function dialogueCards(d: Dialogue): LearnItem[] {
  const card: DialogueCard = {
    kind: "dialogue",
    dialogueId: d.id,
    title: d.title,
    cast: d.cast,
    lines: d.lines.map((line) => ({ who: line.who, text: line.text, translation: line.translation })),
  };
  const checks = d.questions.map<ComprehensionCard>((q) => ({
    kind: "check", type: "comprehension", dialogueId: d.id, prompt: q.prompt, options: q.options, answer: q.answer,
  }));
  return [card, ...checks];
}
