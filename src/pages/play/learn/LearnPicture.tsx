import { SPRITE_SIZE } from "../../../art/types";
import { spriteFor } from "../../../art/sprites";

/* A concept picture: the 16x16 registry sprite drawn as crisp SVG cells (pure DOM, no Pixi on the Play page).
   Concepts without a sprite render nothing, so the card simply has no picture area. */
interface Props { image?: string; label: string }

export function LearnPicture({ image, label }: Props) {
  const sprite = spriteFor(image);
  if (!sprite) return null;
  const cells = sprite.rows.flatMap((row, y) =>
    [...row].flatMap((ch, x) => (sprite.legend[ch] ? [{ x, y, fill: sprite.legend[ch] }] : [])),
  );
  return (
    <svg className="learn-pic" viewBox={`0 0 ${SPRITE_SIZE} ${SPRITE_SIZE}`} role="img" aria-label={label} shapeRendering="crispEdges">
      {cells.map((c) => <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={1} height={1} fill={c.fill} />)}
    </svg>
  );
}
