import { Graphics } from "pixi.js";
import type { Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { ClozePanelLogic } from "../../../mechanics/cloze-panel/logic";
import type { ClozeItem, GameContext, GameInstance } from "../../../types";
import { boxFor, buildBubble, buildHudStrip, buildSky } from "../_shared/art-world";
import { C, MOOD_RAMP } from "../_shared/palette";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../../video-games/_shared/fx";
import { drawBar, drawMark, Hud } from "../../video-games/_shared/hud";
import { Scene } from "../../video-games/_shared/scene";
import { bubbleLayout } from "./layout";
import type { BubbleTuning } from "./layout";

const isCloze = (i: { shape: string }): i is ClozeItem => i.shape === "cloze";

/** Read the sentence in the speech bubble and pick the word that fills the gap. The bubble fills in on the answer. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as BubbleTuning;
  const items = ctx.items.filter(isCloze);
  const options = Math.max(...items.map((i) => i.options.length));
  const L = bubbleLayout(ctx.width, ctx.height, t, options);
  const logic = new ClozePanelLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const dyn = new Graphics();
  const pen = new Pen(dyn);

  scene.sprite(scene.tex(buildSky(ctx.width, ctx.height, L.hud, { ramp: MOOD_RAMP.idle, dot: C.white })));
  scene.sprite(scene.tex(buildHudStrip(ctx.width, L.hud)));
  scene.sprite(scene.tex(buildBubble({ w: L.bubble.w, h: L.bubble.h, mood: "idle", tailX: t.bubbleTailX, tail: "down" })), L.bubble.x, L.bubble.y);
  const text: Text = scene.text(t.textSize, "#160c10");
  text.style.wordWrap = true;
  text.style.wordWrapWidth = L.bubble.w - 2 * t.textPad;
  text.position.set(L.bubble.x + t.textPad, L.bubble.y + t.textPad);

  const boxTex = { idle: scene.tex(boxFor(L.boxes[0].w, L.boxes[0].h, "idle")), good: scene.tex(boxFor(L.boxes[0].w, L.boxes[0].h, "good")), bad: scene.tex(boxFor(L.boxes[0].w, L.boxes[0].h, "bad")) };
  const boxes = L.boxes.map((r) => {
    const sp = scene.sprite(boxTex.idle, r.x, r.y);
    const label: Text = scene.text(t.textSize, "#160c10");
    label.anchor.set(0.5);
    label.position.set(r.x + r.w / 2, r.y + r.h / 2);
    scene.view.addChild(sp, label);
    return { sp, label };
  });
  scene.view.addChild(dyn);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });
  let shown = 0;

  const refresh = () => {
    shown = logic.serial;
    boxes.forEach((b, i) => {
      const opt = logic.item.options[i];
      b.sp.visible = b.label.visible = opt !== undefined;
      b.label.text = opt ?? "";
    });
  };
  refresh();

  const draw = () => {
    const fb = logic.feedback;
    text.text = logic.bubbleText;
    boxes.forEach((b, i) => {
      if (!b.sp.visible) return;
      const state = !fb ? "idle" : i === logic.item.answer ? "good" : i === fb.choice ? "bad" : "idle";
      b.sp.texture = boxTex[state];
    });
    dyn.clear();
    const low = logic.patienceFraction <= t.lowPatience;
    drawBar(pen, L.patience.x, L.patience.y, L.patience.w, L.patience.h, logic.phase === "asking" ? logic.patienceFraction : 0, low ? C.red : C.ink);
    if (fb) {
      if (fb.choice >= 0) markOver(fb.choice, fb.correct);
      if (!fb.correct) markOver(logic.item.answer, true);
    }
    fx.draw(pen);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  const markOver = (i: number, ok: boolean) => {
    const r = L.boxes[i];
    drawMark(pen, ok, r.x + r.w - t.markBoxW - t.markInset, r.y + t.markInset, t.markScale);
  };

  const pick = (i: number) => {
    const ok = logic.choose(i);
    if (ok === null) return;
    const r = L.boxes[i];
    fx.burst(r.x + r.w / 2, r.y + r.h / 2, ok ? SPARKS_OK : SPARKS_BAD, ok ? t.sparksCorrect : t.sparksWrong);
  };

  return {
    view: scene.view,
    start() { /* the countdown only animates */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") pick(a.index);
      else if (a.type === "point") {
        const i = L.boxes.findIndex((r) => pointInRect(a, r));
        if (i >= 0) pick(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "speech-bubble", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
