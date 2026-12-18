import { Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { DoorsLogic } from "../../../mechanics/doors/logic";
import type { DoorItem } from "../../../mechanics/doors/logic";
import type { ChoiceItem, GameContext, GameInstance } from "../../../types";
import { buildPlate, NEON } from "../_shared/art";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../_shared/fx";
import { drawBar, drawMark, Hud } from "../_shared/hud";
import { Scene, setFitted } from "../_shared/scene";
import { buildDoor, buildWall } from "./art";
import type { DoorState } from "./art";
import { doorsLayout } from "./layout";
import type { DoorsTuning } from "./layout";

const isChoice = (i: { shape: string }): i is ChoiceItem => i.shape === "choice";
const MARK_SCALE = 2;
const MARK_W = 9;
const MARK_LIFT = 12;
const LABEL_PAD = 3;
const CURSOR_INSET = 2;
const DIM_ALPHA = 0.4;

/** One room, one door per option; the prompt says which door is safe. The torch goes out if you dawdle. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as DoorsTuning;
  const items: DoorItem[] = ctx.items.filter(isChoice).map((i) => ({ id: i.id, prompt: i.prompt, options: i.options, answer: i.answer }));
  const doorsN = Math.max(...items.map((i) => i.options.length));
  const L = doorsLayout(ctx.width, ctx.height, t, doorsN);
  const logic = new DoorsLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();

  scene.sprite(scene.tex(buildWall(L)));
  const doorTex = { idle: scene.tex(buildDoor(L.doors[0].w, L.doors[0].h, "idle")), good: scene.tex(buildDoor(L.doors[0].w, L.doors[0].h, "good")), bad: scene.tex(buildDoor(L.doors[0].w, L.doors[0].h, "bad")) };
  const plateTex = { idle: scene.tex(buildPlate(L.plaques[0].w, L.plaques[0].h, "idle")), good: scene.tex(buildPlate(L.plaques[0].w, L.plaques[0].h, "good")), bad: scene.tex(buildPlate(L.plaques[0].w, L.plaques[0].h, "bad")) };
  const dyn = new Graphics();
  const pen = new Pen(dyn);
  scene.sprite(scene.tex(buildPlate(L.sign.w, L.sign.h, "idle")), L.sign.x, L.sign.y);
  const prompt: Text = scene.text(11, "#ffffff");
  prompt.anchor.set(0.5);
  prompt.position.set(L.sign.x + L.sign.w / 2, L.sign.y + L.sign.h / 2);

  const doors = L.doors.map((d, i) => {
    const sp: Sprite = scene.sprite(doorTex.idle, d.x - 1, d.y - 1);
    const pl: Sprite = scene.sprite(plateTex.idle, L.plaques[i].x - 1, L.plaques[i].y - 1);
    const label: Text = scene.text(8, "#ffffff");
    label.anchor.set(0.5);
    label.position.set(L.plaques[i].x + L.plaques[i].w / 2, L.plaques[i].y + L.plaques[i].h / 2);
    return { sp, pl, label };
  });
  scene.view.addChild(dyn);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  let shown = 0;

  const refresh = () => {
    shown = logic.serial;
    setFitted(prompt, logic.item.prompt, L.sign.w - 8);
    doors.forEach((d, i) => {
      const opt = logic.item.options[i];
      const on = opt !== undefined;
      d.sp.visible = d.pl.visible = d.label.visible = on;
      if (on) setFitted(d.label, opt, L.plaques[i].w - 2 * LABEL_PAD);
    });
  };
  refresh();

  const doorState = (i: number): DoorState => {
    const fb = logic.feedback;
    if (!fb) return "idle";
    if (i === logic.item.answer) return "good";
    return i === fb.choice ? "bad" : "idle";
  };

  const markAbove = (i: number, ok: boolean) => {
    const d = L.doors[i];
    drawMark(pen, ok, d.x + Math.floor((d.w - MARK_W) / 2), d.y - MARK_LIFT, MARK_SCALE);
  };

  const draw = () => {
    dyn.clear();
    const fb = logic.feedback;
    drawBar(pen, L.torch.x, L.torch.y, L.torch.w, L.torch.h, logic.torchFraction, NEON.yellow);
    doors.forEach((d, i) => {
      const st = doorState(i);
      d.sp.texture = doorTex[st];
      d.pl.texture = plateTex[st];
      d.sp.alpha = st === "idle" && fb ? DIM_ALPHA : 1;
    });
    if (logic.phase === "choosing") {
      const c = L.doors[logic.cursor];
      pen.rect(NEON.cyan, c.x - CURSOR_INSET, c.y - CURSOR_INSET, c.w + 2 * CURSOR_INSET, 1);
      pen.rect(NEON.cyan, c.x - CURSOR_INSET, c.y + c.h + CURSOR_INSET - 1, c.w + 2 * CURSOR_INSET, 1);
      pen.rect(NEON.cyan, c.x - CURSOR_INSET, c.y - CURSOR_INSET, 1, c.h + 2 * CURSOR_INSET);
      pen.rect(NEON.cyan, c.x + c.w + CURSOR_INSET - 1, c.y - CURSOR_INSET, 1, c.h + 2 * CURSOR_INSET);
    }
    if (fb) {
      if (fb.choice >= 0) markAbove(fb.choice, fb.correct);
      if (!fb.correct) markAbove(logic.item.answer, true);
    }
    fx.draw(pen);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  const open = (i: number) => {
    const ok = logic.open(i);
    if (ok === null) return;
    const d = L.doors[i];
    fx.burst(d.x + d.w / 2, d.y + d.h / 3, ok ? SPARKS_OK : SPARKS_BAD, ok ? t.sparksCorrect : t.sparksWrong);
  };

  return {
    view: scene.view,
    start() { /* the torch burns from the first active update */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") open(a.index);
      else if (a.type === "move") logic.move(a.dx);
      else if (a.type === "confirm") open(logic.cursor);
      else if (a.type === "point") {
        const i = L.doors.findIndex((r) => pointInRect(a, r));
        if (i >= 0) open(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "dungeon-doors", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
