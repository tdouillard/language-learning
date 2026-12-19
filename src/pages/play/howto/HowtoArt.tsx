import type { ItemShape } from "../../../games/types";
import { SHAPE_ART } from "./shapes";

/** The how-to illustration for a game's item shape. Decorative: the how-to sentence beside it is the text alternative.
 *  It plays once and rests on its end frame; `still` (the app setting or reduced motion) shows that frame at once. */
export function HowtoArt({ shape, still }: { shape: ItemShape; still?: boolean }) {
  const Art = SHAPE_ART[shape];
  return (
    <div className={`howto-art howto-art--${shape}${still ? " howto-art--still" : ""}`} aria-hidden="true">
      <Art />
    </div>
  );
}
