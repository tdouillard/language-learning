import { Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { SortBinsLogic } from "../../../mechanics/sort-bins/choose-bin";
import type { CategorizeItem, GameContext, GameInstance } from "../../../types";
import { boxFor, buildSky } from "../_shared/art-world";
import { C, MOOD_RAMP } from "../_shared/palette";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../../video-games/_shared/fx";
import { drawBar, drawMark, Hud } from "../../video-games/_shared/hud";
import { Scene } from "../../video-games/_shared/scene";
import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.ink-studio`. */
interface InkTuning {
  hearts: number; patienceMs: number; correctFeedbackMs: number; wrongRevealMs: number; lowPatience: number;
  hudHeight: number; timerBarWidth: number; sparksCorrect: number; sparksWrong: number;
  wordTop: number; wordW: number; wordH: number; patienceGapY: number; patienceBarH: number;
  binW: number; binH: number; binGap: number; binsFromBottom: number;
  textSize: number; markScale: number; markBoxW: number; markInset: number;
}

const isCategorize = (i: { shape: string }): i is CategorizeItem => i.shape === "categorize";

/** A word appears in a comic panel; drop it into the ink pot of its gender. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as InkTuning;
  const items = ctx.items.filter(isCategorize);
  const bins = Math.max(...items.map((i) => i.bins.length));
  const hud = t.hudHeight;
  const word: Rect = { x: Math.floor((ctx.width - t.wordW) / 2), y: hud + t.wordTop, w: t.wordW, h: t.wordH };
  const patience: Rect = { x: word.x, y: word.y + word.h + t.patienceGapY, w: word.w, h: t.patienceBarH };
  const binY = ctx.height - t.binsFromBottom - t.binH;
  const binRowW = bins * t.binW + (bins - 1) * t.binGap;
  const binX0 = Math.floor((ctx.width - binRowW) / 2);
  const binRects: Rect[] = Array.from({ length: bins }, (_, i) => ({ x: binX0 + i * (t.binW + t.binGap), y: binY, w: t.binW, h: t.binH }));

  const logic = new SortBinsLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const dyn = new Graphics();
  const pen = new Pen(dyn);

  scene.sprite(scene.tex(buildSky(ctx.width, ctx.height, hud, { ramp: MOOD_RAMP.idle, dot: C.white })));
  const wordTex = scene.tex(boxFor(word.w, word.h, "idle"));
  scene.sprite(wordTex, word.x, word.y);
  const wordText: Text = scene.text(t.textSize + 2, "#160c10");
  wordText.anchor.set(0.5);
  wordText.position.set(word.x + word.w / 2, word.y + word.h / 2);
  const binTex = { idle: scene.tex(boxFor(t.binW, t.binH, "idle")), good: scene.tex(boxFor(t.binW, t.binH, "good")), bad: scene.tex(boxFor(t.binW, t.binH, "bad")) };
  const binViews = binRects.map((r) => {
    const sp: Sprite = scene.sprite(binTex.idle, r.x, r.y);
    const label: Text = scene.text(t.textSize, "#160c10");
    label.anchor.set(0.5);
    label.position.set(r.x + r.w / 2, r.y + r.h / 2);
    scene.view.addChild(label);
    return { sp, label };
  });
  scene.view.addChild(dyn);
  const hudView = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });
  let shown = 0;

  const refresh = () => {
    shown = logic.serial;
    wordText.text = logic.item.label;
    binViews.forEach((b, i) => {
      const label = logic.item.bins[i];
      b.sp.visible = b.label.visible = label !== undefined;
      b.label.text = label ?? "";
    });
  };
  refresh();

  const draw = () => {
    const fb = logic.feedback;
    binViews.forEach((b, i) => {
      if (!b.sp.visible) return;
      b.sp.texture = !fb ? binTex.idle : i === logic.answer ? binTex.good : i === fb.choice ? binTex.bad : binTex.idle;
    });
    dyn.clear();
    const low = logic.patienceFraction <= t.lowPatience;
    drawBar(pen, patience.x, patience.y, patience.w, patience.h, fb ? 0 : logic.patienceFraction, low ? C.red : C.ink);
    if (fb) {
      if (fb.choice >= 0) markBin(fb.choice, fb.correct);
      if (!fb.correct) markBin(logic.answer, true);
    }
    fx.draw(pen);
    hudView.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  const markBin = (i: number, ok: boolean) => {
    const r = binRects[i];
    drawMark(pen, ok, r.x + r.w - t.markBoxW - t.markInset, r.y + t.markInset, t.markScale);
  };

  const pick = (i: number) => {
    const ok = logic.choose(i);
    if (ok === null) return;
    const r = binRects[i];
    fx.burst(r.x + r.w / 2, r.y, ok ? SPARKS_OK : SPARKS_BAD, ok ? t.sparksCorrect : t.sparksWrong);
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
        const i = binRects.findIndex((r) => pointInRect(a, r));
        if (i >= 0) pick(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "ink-studio", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
