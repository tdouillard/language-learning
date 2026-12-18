import { Graphics } from "pixi.js";
import type { Sprite, Text, Texture } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { ShooterLogic } from "../../../mechanics/shooter/logic";
import type { ChoiceItem, GameContext, GameInstance } from "../../../types";
import { NEON, NEON_ACCENTS, VIOLET, buildPanel, buildPlate } from "../_shared/art";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../_shared/fx";
import { Hud, drawMark } from "../_shared/hud";
import { Parallax, Scene, setFitted } from "../_shared/scene";
import { buildBackdrop, buildEnemy, buildFarStars, buildNearStars, buildShip } from "./art";
import { bulletY, enemyTop, laneAt, laneCenter, buildLayout, markPos, stepLane } from "./layout";
import type { BlasterTuning } from "./layout";

const BADGE = 9;
const MARK_SCALE = 2;
const MARK_LIFT = 12;
/** drawMark's backing box in mark pixels. */
const MARK_W = 9;
const MARK_H = 7;
const FRAME_COUNT = 2;
const DIM = 0.35;
const BULLET_W = 2;
const BULLET_H = 6;

const isChoice = (i: { shape: string }): i is ChoiceItem => i.shape === "choice";

export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as BlasterTuning;
  const items = ctx.items.filter(isChoice);
  const lanes = Math.max(...items.map((i) => i.options.length));
  const L = buildLayout(ctx.width, ctx.height, t, lanes);
  const logic = new ShooterLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const view = scene.view;
  const motion = ctx.reducedMotion ? 0 : 1;

  scene.sprite(scene.tex(buildBackdrop(L)));
  const stars = [
    new Parallax(scene, scene.tex(buildFarStars()), 0, L.hud, false, t.starSpeedFar * motion),
    new Parallax(scene, scene.tex(buildNearStars()), 0, L.hud, false, t.starSpeedNear * motion),
  ];
  const dyn = new Graphics();
  const pen = new Pen(dyn);

  const plates = { idle: scene.tex(buildPlate(L.labelW, L.labelHeight, "idle")), good: scene.tex(buildPlate(L.labelW, L.labelHeight, "good")), bad: scene.tex(buildPlate(L.labelW, L.labelHeight, "bad")) };
  const enemyTex: Texture[][] = Array.from({ length: lanes }, (_, i) =>
    Array.from({ length: FRAME_COUNT }, (_, f) => scene.tex(buildEnemy(i, NEON_ACCENTS[i % NEON_ACCENTS.length], f))));
  const enemies = Array.from({ length: lanes }, (_, i) => {
    const x = laneCenter(L, i) - L.enemyW / 2;
    const body = scene.sprite(enemyTex[i][0], x, 0);
    body.scale.set(t.enemyScale);
    const plate = scene.sprite(plates.idle, x + L.enemyW / 2 - L.labelW / 2 - 1, 0);
    const num = scene.text(L.labelFont, NEON.yellow);
    num.text = String(i + 1);
    const label = scene.text(L.labelFont, "#ffffff");
    return { body, plate, num, label, x };
  });
  const ship = scene.sprite(scene.tex(buildShip()), 0, L.shipY);
  ship.scale.set(t.shipScale);
  ship.y = L.shipY;
  view.addChild(dyn);
  scene.sprite(scene.tex(buildPanel(L.prompt.w, L.prompt.h, VIOLET, NEON.magenta)), L.prompt.x - 1, L.prompt.y - 1);
  const prompt: Text = scene.text(11, "#ffffff");
  prompt.anchor.set(0.5);
  prompt.position.set(L.prompt.x + L.prompt.w / 2, L.prompt.y + L.prompt.h / 2);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  let clock = 0;
  let shown = 0;
  let spoken = false;
  let shipX = laneCenter(L, logic.shipLane);

  const refresh = () => {
    const item = logic.item;
    shown = logic.serial;
    spoken = false;
    setFitted(prompt, item.prompt, L.prompt.w - 8);
    enemies.forEach((e, i) => {
      const opt = item.options[i];
      const on = opt !== undefined;
      [e.body, e.plate, e.num, e.label].forEach((s: Sprite | Text) => { s.visible = on; s.alpha = 1; });
      if (on) setFitted(e.label, opt, L.labelW - BADGE - 6);
    });
  };
  refresh();

  const fire = (lane: number) => { if (logic.fire(lane)) ctx.audio.stop(); };

  const draw = () => {
    dyn.clear();
    const fb = logic.feedback;
    ship.x = Math.round(shipX - L.shipW / 2);
    enemies.forEach((e, i) => {
      if (e.body.visible === false && i >= logic.laneCount) return;
      const bob = Math.trunc(Math.sin(clock / t.enemyBobMs + i) * t.enemyBobPx) * motion;
      const top = enemyTop(L, logic.enemyY, i) + bob;
      const hit = fb !== null && fb.lane === i;
      const reveal = fb !== null && i === logic.item.answer;
      e.body.texture = enemyTex[i][Math.floor(clock / (t.enemyBobMs * 2)) % FRAME_COUNT];
      e.body.y = top;
      e.plate.y = top + L.enemyW * (14 / 16) + t.labelGap;
      e.plate.texture = fb ? (reveal ? plates.good : hit ? plates.bad : plates.idle) : plates.idle;
      e.num.position.set(e.plate.x + 4, e.plate.y + (L.labelHeight - e.num.height) / 2);
      e.label.position.set(e.plate.x + BADGE + 4 + (L.labelW - BADGE - 6 - e.label.width) / 2, e.plate.y + (L.labelHeight - e.label.height) / 2);
      e.body.visible = !(hit && fb !== null);
      e.body.alpha = fb && !reveal ? DIM : 1;
      if (fb && (hit || reveal)) {
        const m = markPos(L, i, top, MARK_W * MARK_SCALE, MARK_H * MARK_SCALE);
        drawMark(pen, reveal, m.x + MARK_SCALE, m.y + MARK_SCALE, MARK_SCALE);
      }
    });
    const b = logic.bullet;
    if (b) {
      const x = laneCenter(L, b.lane) - 1;
      const y = bulletY(L, b.y, b.lane, logic.enemyY);
      pen.rect(NEON.cyan, x, y, BULLET_W, BULLET_H);
      pen.rect("#ffffff", x, y, 1, BULLET_H);
      pen.rect(NEON.cyan, x, y + BULLET_H, BULLET_W, 3, 0.4);
    }
    if (fb && fb.lane === -1) drawMark(pen, false, Math.round(shipX) - 4, L.shipY - MARK_LIFT, MARK_SCALE);
    fx.draw(pen);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  return {
    view,
    start() { /* waves start falling on the first active update */ },
    update(dtMs, active) {
      clock += dtMs;
      stars.forEach((s) => s.update(dtMs));
      const before = logic.feedback;
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      const fb = logic.feedback;
      if (active && fb && fb !== before) {
        const i = fb.lane >= 0 ? fb.lane : logic.item.answer;
        const cx = laneCenter(L, i);
        const cy = enemyTop(L, logic.enemyY, i) + L.enemyW / 2;
        fx.burst(cx, cy, fb.correct ? SPARKS_OK : SPARKS_BAD, fb.correct ? t.sparksCorrect : t.sparksWrong);
        if (!spoken) { spoken = true; void ctx.audio.play({ url: logic.item.audio, text: logic.item.options[logic.item.answer], lang: ctx.lang }); }
      }
      const target = laneCenter(L, logic.shipLane);
      shipX = ctx.reducedMotion ? target : shipX + (target - shipX) * Math.min(1, dtMs / t.shipSlideMs);
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") fire(a.index);
      else if (a.type === "move") logic.setLane(stepLane(L, logic.shipLane, a.dx, a.dy, logic.laneCount));
      else if (a.type === "confirm") fire(logic.shipLane);
      else if (a.type === "point") fire(laneAt(L, a.x, a.y));
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "pixel-blaster", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
