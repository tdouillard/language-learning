import { Container, Graphics } from "pixi.js";
import type { Texture } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { SliceLogic, segmentHitsRect } from "../../../mechanics/sort-bins/slice-logic";
import type { GameContext, GameInstance, CategorizeItem } from "../../../types";
import { buildHeart } from "../_shared/heart";
import { buildFood, foodKey, FOOD_SIZE } from "../_shared/food-sprites";
import { buildKnife, buildBoard, buildChip } from "../_shared/props";
import { drawMark, drawPatience } from "../_shared/hud";
import { DARK_TEXT } from "../_shared/palette";
import { KitchenHud, makeText, TextureBag } from "../_shared/stage";
import { chopLayout } from "./layout";
import type { ChopLayout, ChopTuning } from "./layout";

const isCategorize = (i: { shape: string }): i is CategorizeItem => i.shape === "categorize";

/** Slice the ingredients that match the rule on the recipe card and leave the rest. Tap a cell, or swipe across cells. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as ChopTuning;
  const items = ctx.items.filter(isCategorize);
  const L: ChopLayout = chopLayout(ctx.width, ctx.height, t);
  const logic = new SliceLogic(items, t, ctx.scoring, ctx.rng);
  const bag = new TextureBag();
  const view = new Container();
  view.addChild(bag.sprite(buildBoard(ctx.width, ctx.height - L.hud), 0, L.hud));
  const hud = new KitchenHud(view, ctx, bag, {
    hearts: t.hearts, timerBarWidth: t.timerBarWidth, lowPatience: t.lowPatience, heartTexture: bag.tex(buildHeart()),
  });

  const recipePlate = bag.tex(buildChip(L.recipe.w, L.recipe.h, "idle"));
  view.addChild(bag.sprite(recipePlate, L.recipe.x - 1, L.recipe.y - 1));
  const knife = bag.sprite(bag.tex(buildKnife()));
  knife.scale.set(t.knifeScale);
  knife.position.set(L.recipe.x + t.recipePad, L.recipe.y + Math.floor((L.recipe.h - knife.height) / 2));
  const recipeText = makeText(t.recipeTextSize, DARK_TEXT);
  recipeText.position.set(knife.x + knife.width + t.recipePad, L.recipe.y + Math.floor((L.recipe.h - t.recipeTextSize) / 2));
  view.addChild(knife, recipeText);

  const cw = L.cells[0].w;
  const ch = L.cells[0].h;
  const plates = { idle: bag.tex(buildChip(cw, ch, "idle")), good: bag.tex(buildChip(cw, ch, "good")), bad: bag.tex(buildChip(cw, ch, "bad")) };
  const foods = new Map<string, Texture | null>();
  const foodFor = (image?: string): Texture | null => {
    const key = foodKey(image);
    if (!foods.has(key)) { const b = buildFood(key); foods.set(key, b ? bag.tex(b) : null); }
    return foods.get(key) ?? null;
  };
  const cells = L.cells.map((r) => {
    const plate = bag.sprite(plates.idle, r.x - 1, r.y - 1);
    const food = bag.sprite(plates.idle, r.x + Math.floor((r.w - FOOD_SIZE * t.foodScale) / 2), r.y + t.markInset);
    food.scale.set(t.foodScale);
    const label = makeText(t.cellLabelSize, DARK_TEXT);
    label.anchor.set(0.5, 0);
    label.position.set(r.x + r.w / 2, r.y + r.h - t.cellLabelBottom);
    view.addChild(plate, food, label);
    return { plate, food, label };
  });
  const dyn = new Graphics();
  view.addChild(dyn);
  const pen = new Pen(dyn);

  const draw = () => {
    const board = logic.board;
    recipeText.text = logic.rule;
    cells.forEach((c, i) => {
      const g = board[i];
      c.plate.visible = c.food.visible = c.label.visible = g !== undefined;
      if (!g) return;
      const bad = g.mark === "bad" || g.mark === "missed";
      const good = g.mark === "ok" || g.mark === "kept";
      c.plate.texture = bad ? plates.bad : good ? plates.good : plates.idle;
      const ft = foodFor(g.item.image);
      c.food.visible = ft !== null;
      if (ft) c.food.texture = ft;
      c.label.text = g.item.label;
    });
    dyn.clear();
    board.forEach((g, i) => {
      if (g.mark === "idle") return;
      const r = L.cells[i];
      drawMark(pen, g.mark === "ok" || g.mark === "kept", r.x + r.w - t.markBoxW - t.markInset, r.y + t.markInset, t.markScale);
    });
    const slicing = logic.phase === "slicing";
    drawPatience(pen, L.timer.x, L.timer.y, L.timer.w, slicing ? logic.timeFraction : 0, logic.timeFraction <= t.lowPatience);
    hud.update(logic.hearts, logic.score.score);
  };

  const sliceAt = (i: number) => { if (i < logic.board.length) logic.slice(i); };

  return {
    view,
    start() { /* the countdown only animates */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") sliceAt(a.index);
      else if (a.type === "point") {
        const i = L.cells.findIndex((r) => pointInRect(a, r));
        if (i >= 0) sliceAt(i);
      } else if (a.type === "swipe") {
        // A swipe slices every cell its path crosses; cells already sliced ignore the second hit.
        L.cells.forEach((r, i) => {
          if (segmentHitsRect(a.x0, a.y0, a.x1, a.y1, r)) sliceAt(i);
        });
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "chop-chop", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); bag.destroy(); view.destroy({ children: true }); },
  };
}
