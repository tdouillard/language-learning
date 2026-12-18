import type { GameContext, GameInstance, SequenceItem } from "../../../types";
import { createAssemble } from "../_shared/assemble";
import type { AssembleTuning } from "../_shared/assemble-layout";

const isSequence = (i: { shape: string }): i is SequenceItem => i.shape === "sequence";

/** Put the recipe steps (sentence tokens) back in order. Tap a token to place it, tap a slot to take it back. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as AssembleTuning;
  return createAssemble("recipe-steps", ctx, ctx.items.filter(isSequence), t);
}
