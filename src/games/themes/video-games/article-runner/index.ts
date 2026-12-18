import { Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { RunnerLogic } from "../../../mechanics/runner/logic";
import type { RunnerItem } from "../../../mechanics/runner/logic";
import type { ChoiceItem, GameContext, GameInstance } from "../../../types";
import { buildPlate } from "../_shared/art";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../_shared/fx";
import { drawMark, Hud } from "../_shared/hud";
import { Parallax, Scene, setFitted } from "../_shared/scene";
import { buildFloor, buildHero, buildSky } from "./art";
import { gateX, runnerLayout } from "./layout";
import type { RunnerTuning } from "./layout";

const isChoice = (i: { shape: string }): i is ChoiceItem => i.shape === "choice";
const MARK_SCALE = 2;
const MARK_LIFT = 12;
const LABEL_PAD = 3;
const BOB_PX = 1;

/** Article gate: a staircase of platforms, each carrying one article; pick the one the noun takes before the gate reaches you. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as RunnerTuning;
  const items: RunnerItem[] = ctx.items.filter(isChoice).map((i) => ({ id: i.id, prompt: i.prompt, options: i.options, answer: i.answer }));
  const lanes = Math.max(...items.map((i) => i.options.length));
  const L = runnerLayout(ctx.width, ctx.height, t, lanes);
  const logic = new RunnerLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const motion = ctx.reducedMotion ? 0 : 1;

  const sky = new Parallax(scene, scene.tex(buildSky(L)), 0, 0, true, t.skylineSpeed * motion);
  scene.sprite(scene.tex(buildFloor(L)), 0, L.groundY);
  const hero = scene.sprite(scene.tex(buildHero()), L.heroX, L.groundY - L.heroH);
  hero.scale.set(t.heroScale);
  const dyn = new Graphics();
  const pen = new Pen(dyn);
  const plateW = L.rows[0].w;
  const plateH = L.rows[0].h;
  const plates = { idle: scene.tex(buildPlate(plateW, plateH, "idle")), good: scene.tex(buildPlate(plateW, plateH, "good")), bad: scene.tex(buildPlate(plateW, plateH, "bad")) };
  const platforms = L.rows.map(() => {
    const plate: Sprite = scene.sprite(plates.idle);
    const label: Text = scene.text(8, "#ffffff");
    return { plate, label };
  });
  scene.view.addChild(dyn);
  scene.sprite(scene.tex(buildPlate(L.prompt.w, L.prompt.h, "idle")), L.prompt.x - 1, L.prompt.y - 1);
  const prompt: Text = scene.text(11, "#ffffff");
  prompt.anchor.set(0.5);
  prompt.position.set(L.prompt.x + L.prompt.w / 2, L.prompt.y + L.prompt.h / 2);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  let clock = 0;
  let shown = 0;

  const refresh = () => {
    shown = logic.serial;
    setFitted(prompt, logic.item.prompt, L.prompt.w - 8);
    platforms.forEach((p, i) => {
      const opt = logic.item.options[i];
      const on = opt !== undefined;
      p.plate.visible = p.label.visible = on;
      if (on) setFitted(p.label, opt, plateW - 2 * LABEL_PAD);
    });
  };
  refresh();

  const draw = () => {
    dyn.clear();
    const fb = logic.feedback;
    const gx = gateX(L, logic.progress);
    const bob = Math.trunc(Math.sin(clock / t.runStepMs) * BOB_PX) * motion;
    const chosen = logic.chosen;
    hero.y = (chosen !== null ? L.rows[chosen].y - L.heroH + plateH : L.groundY - L.heroH) + bob;
    platforms.forEach((p, i) => {
      const r = L.rows[i];
      p.plate.position.set(Math.round(gx), r.y);
      p.label.position.set(Math.round(gx) + LABEL_PAD, r.y + Math.floor((plateH - 8) / 2));
      const hit = fb !== null && fb.choice === i;
      const reveal = fb !== null && i === logic.item.answer;
      p.plate.texture = fb ? (reveal ? plates.good : hit ? plates.bad : plates.idle) : plates.idle;
      if (fb && (hit || reveal)) drawMark(pen, reveal, Math.round(gx) + plateW - 4, r.y - MARK_LIFT, MARK_SCALE);
    });
    fx.draw(pen);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  const pick = (i: number) => { logic.choose(i); };

  return {
    view: scene.view,
    start() { /* the gate rolls in from the first active update */ },
    update(dtMs, active) {
      clock += dtMs;
      sky.update(dtMs);
      const before = logic.feedback;
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      const fb = logic.feedback;
      if (active && fb && fb !== before) {
        const i = fb.choice >= 0 ? fb.choice : logic.item.answer;
        fx.burst(L.heroX + L.heroW, L.rows[i].y, fb.correct ? SPARKS_OK : SPARKS_BAD, fb.correct ? t.sparksCorrect : t.sparksWrong);
      }
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") pick(a.index);
      else if (a.type === "move") logic.move(a.dy);
      else if (a.type === "confirm") pick(logic.cursor);
      else if (a.type === "point") {
        const gx = Math.round(gateX(L, logic.progress));
        const i = L.rows.findIndex((r) => pointInRect(a, { x: gx, y: r.y, w: r.w, h: r.h }));
        if (i >= 0) pick(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "article-runner", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
