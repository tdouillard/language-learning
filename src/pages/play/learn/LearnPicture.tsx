import { FOOD_GRIDS, FOOD_LEGEND, FOOD_SIZE, foodKey } from "../../../games/themes/kitchen/_shared/food-sprites";

/* A concept picture: the 16x16 kitchen sprite drawn as crisp SVG cells (pure DOM, no Pixi on the Play page).
   Concepts without a sprite render nothing, so the card simply has no picture area. */
interface Props { image?: string; label: string }

export function LearnPicture({ image, label }: Props) {
  const rows = FOOD_GRIDS[foodKey(image)];
  if (!rows) return null;
  const cells = rows.flatMap((row, y) =>
    [...row].flatMap((ch, x) => (FOOD_LEGEND[ch] ? [{ x, y, fill: FOOD_LEGEND[ch] }] : [])),
  );
  return (
    <svg className="learn-pic" viewBox={`0 0 ${FOOD_SIZE} ${FOOD_SIZE}`} role="img" aria-label={label} shapeRendering="crispEdges">
      {cells.map((c) => <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={1} height={1} fill={c.fill} />)}
    </svg>
  );
}
