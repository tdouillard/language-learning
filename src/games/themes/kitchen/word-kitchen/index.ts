import type { FormBuildItem, GameContext, GameInstance, SequenceItem } from "../../../types";
import { createAssemble } from "../_shared/assemble";
import type { AssembleItem } from "../_shared/assemble";
import type { AssembleTuning } from "../_shared/assemble-layout";

const isForm = (i: { shape: string }): i is FormBuildItem => i.shape === "form-build";

/** Build the word: its parts (stem + ending) are shown shuffled; put them in the right order. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as AssembleTuning;
  const items: AssembleItem[] = ctx.items.filter(isForm).map((f): SequenceItem & { prompt: string } => ({
    shape: "sequence", id: f.id, tokens: f.parts, prompt: f.prompt,
  }));
  return createAssemble("word-kitchen", ctx, items, t);
}
