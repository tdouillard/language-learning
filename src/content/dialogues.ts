import type { Dialogue } from "./types";

/* Dialogue lookups shared by the lesson path, the Learn step and the generators. Pure. */

/** The dialogue with this id, or undefined (the validator reports unknown ids). */
export const findDialogue = (dialogues: readonly Dialogue[], id: string): Dialogue | undefined => dialogues.find((d) => d.id === id);
