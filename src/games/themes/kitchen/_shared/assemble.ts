import { Container, Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { ArrangeLogic } from "../../../mechanics/shuffle/arrange";
import type { GameContext, GameInstance, SequenceItem } from "../../../types";
import { assembleLayout } from "./assemble-layout";
import type { AssembleLayout, AssembleTuning } from "./assemble-layout";
import { buildHeart } from "./heart";
import { drawMark, drawPatience } from "./hud";
import { DARK_TEXT } from "./palette";
import { buildBoard, buildChip } from "./props";
import { KitchenHud, makeText, TextureBag } from "./stage";

/** A sequence item may carry a prompt (form-build items do: "Apfel (plural)"). */
export type AssembleItem = SequenceItem & { prompt?: string };

interface Cell { sp: Sprite; label: Text }

/**
 * Shared scene for "put the tokens back in order": tap a token to place it in the strip, tap a strip slot to take it back.
 * Used by recipe-steps (sentence tokens) and word-kitchen (word parts). All rules live in ArrangeLogic.
 */
export function createAssemble(gameId: string, ctx: GameContext, items: readonly AssembleItem[], t: AssembleTuning): GameInstance {
  const n = Math.max(...items.map((i) => i.tokens.length));
  const L: AssembleLayout = assembleLayout(ctx.width, ctx.height, t, n);
  const logic = new ArrangeLogic(items, t, ctx.scoring, ctx.rng);
  const bag = new TextureBag();
  const view = new Container();
  view.addChild(bag.sprite(buildBoard(ctx.width, ctx.height - L.hud), 0, L.hud));
  const hud = new KitchenHud(view, ctx, bag, {
    hearts: t.hearts, timerBarWidth: t.timerBarWidth, lowPatience: t.lowPatience, heartTexture: bag.tex(buildHeart()),
  });

  const chip = (w: number, h: number) => ({
    idle: bag.tex(buildChip(w, h, "idle")), good: bag.tex(buildChip(w, h, "good")), bad: bag.tex(buildChip(w, h, "bad")),
  });
  const chips = chip(L.pool[0].w, L.pool[0].h);
  const promptPlate = bag.tex(buildChip(L.prompt.w, L.prompt.h, "idle"));
  const promptText = makeText(t.promptTextSize, DARK_TEXT);
  promptText.style.wordWrap = true;
  promptText.style.wordWrapWidth = L.prompt.w - 2 * t.promptPad;
  promptText.position.set(L.prompt.x + t.promptPad, L.prompt.y + t.promptPad);
  view.addChild(bag.sprite(promptPlate, L.prompt.x - 1, L.prompt.y - 1), promptText);

  const cell = (r: { x: number; y: number; w: number; h: number }): Cell => {
    const sp = bag.sprite(chips.idle, r.x - 1, r.y - 1);
    const label = makeText(t.chipTextSize, DARK_TEXT);
    label.anchor.set(0.5);
    label.position.set(r.x + r.w / 2, r.y + r.h / 2);
    view.addChild(sp, label);
    return { sp, label };
  };
  const strip = L.strip.map(cell);
  const pool = L.pool.map(cell);
  const dyn = new Graphics();
  view.addChild(dyn);
  const pen = new Pen(dyn);
  let shown = -1;

  const refresh = () => {
    shown = logic.serial;
    promptText.text = (logic.item as AssembleItem).prompt ?? "";
  };

  const draw = () => {
    const count = logic.pool.length;
    const fb = logic.feedback;
    const placed = logic.shown;
    strip.forEach((c, k) => {
      c.sp.visible = c.label.visible = k < count;
      if (k >= count) return;
      c.label.text = k < placed.length ? placed[k] : "";
      c.sp.texture = fb ? (fb.correct ? chips.good : chips.bad) : chips.idle;
    });
    pool.forEach((c, i) => {
      const on = i < count && !logic.isUsed(i);
      c.sp.visible = c.label.visible = on;
      if (on) c.label.text = logic.pool[i];
    });
    dyn.clear();
    const asking = logic.phase === "arranging";
    drawPatience(pen, L.patience.x, L.patience.y, L.patience.w, asking ? logic.timeFraction : 0, logic.timeFraction <= t.lowPatience);
    if (fb) drawMark(pen, fb.correct, L.prompt.x + L.prompt.w - t.markInset - t.markBoxW, L.prompt.y + t.markInset, t.markScale);
    hud.update(logic.hearts, logic.score.score);
  };

  return {
    view,
    start() { /* the countdown only animates; tokens can be placed once the game is live */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") logic.place(a.index);
      else if (a.type === "back") logic.undo();
      else if (a.type === "point") {
        const p = L.pool.findIndex((r) => pointInRect(a, r));
        if (p >= 0) { logic.place(p); return; }
        const k = L.strip.findIndex((r) => pointInRect(a, r));
        if (k >= 0) logic.remove(k);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId, itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); bag.destroy(); view.destroy({ children: true }); },
  };
}
