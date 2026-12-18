import { Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { ChainLogic } from "../../../mechanics/chain/logic";
import type { ChainItem } from "../../../mechanics/chain/logic";
import type { GameContext, GameInstance, SequenceItem } from "../../../types";
import { buildPlate, NEON } from "../_shared/art";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../_shared/fx";
import { drawBar, drawMark, Hud } from "../_shared/hud";
import { Scene, setFitted } from "../_shared/scene";
import { buildWall } from "./art";
import { chainLayout } from "./layout";
import type { ChainTuning } from "./layout";

const isSequence = (i: { shape: string }): i is SequenceItem => i.shape === "sequence";
const MARK_SCALE = 1;
const MARK_W = 9;
const MARK_LIFT = 2;
const LABEL_PAD = 3;
const CURSOR_INSET = 1;

/** Tokens arrive shuffled as blocks; pick the block that comes next in the sentence to grow the chain. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as ChainTuning;
  const items: ChainItem[] = ctx.items.filter(isSequence).map((i) => ({ id: i.id, tokens: i.tokens }));
  const n = Math.max(...items.map((i) => i.tokens.length));
  const longest = Math.max(...items.flatMap((i) => i.tokens.map((x) => x.length)));
  const L = chainLayout(ctx.width, ctx.height, t, n, longest);
  const logic = new ChainLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const blockW = L.pool[0].w;
  const blockH = L.pool[0].h;

  scene.sprite(scene.tex(buildWall(L)));
  const plates = { idle: scene.tex(buildPlate(blockW, blockH, "idle")), good: scene.tex(buildPlate(blockW, blockH, "good")), bad: scene.tex(buildPlate(blockW, blockH, "bad")) };
  const mkBlock = (r: { x: number; y: number }): { plate: Sprite; label: Text } => {
    const plate = scene.sprite(plates.idle, r.x - 1, r.y - 1);
    const label: Text = scene.text(8, "#ffffff");
    label.anchor.set(0, 0.5);
    label.position.set(r.x + LABEL_PAD, r.y + Math.floor(blockH / 2));
    return { plate, label };
  };
  const rail = L.rail.map(mkBlock);
  const pool = L.pool.map(mkBlock);
  const dyn = new Graphics();
  const pen = new Pen(dyn);
  scene.view.addChild(dyn);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  let shown = 0;
  let cursor = 0;
  let flashBlock = -1;
  let flashMs = 0;
  let flashOk = true;

  const refresh = () => {
    shown = logic.serial;
    cursor = 0;
    pool.forEach((p, b) => {
      const on = b < logic.blockCount;
      p.plate.visible = p.label.visible = on;
      if (on) setFitted(p.label, logic.blockText(b), blockW - 2 * LABEL_PAD);
    });
    rail.forEach((r) => { r.plate.visible = r.label.visible = false; });
  };
  refresh();

  const pickBlock = (b: number) => {
    const verdict = logic.pick(b);
    if (verdict === null) return;
    const ok = verdict === "ok";
    flashBlock = b;
    flashMs = ok ? t.pulseMs : t.shakeMs;
    flashOk = ok;
    const r = L.pool[b];
    fx.burst(r.x + r.w / 2, r.y + r.h / 2, ok ? SPARKS_OK : SPARKS_BAD, ok ? t.sparksCorrect : t.sparksWrong);
  };

  const draw = () => {
    dyn.clear();
    const fb = logic.feedback;
    const placed = logic.placedBlocks;
    rail.forEach((r, s) => {
      const on = s < placed.length;
      r.plate.visible = r.label.visible = on;
      if (!on) return;
      r.label.text = logic.blockText(placed[s]);
      r.plate.texture = fb ? (fb.correct ? plates.good : plates.bad) : plates.idle;
    });
    pool.forEach((p, b) => {
      if (b >= logic.blockCount) return;
      p.plate.visible = p.label.visible = !logic.isUsed(b);
      p.plate.texture = flashBlock === b && flashMs > 0 ? (flashOk ? plates.good : plates.bad) : plates.idle;
    });
    drawBar(pen, L.timer.x, L.timer.y, L.timer.w, L.timer.h, logic.timeFraction, NEON.cyan);
    if (logic.phase === "building" && cursor < logic.blockCount && !logic.isUsed(cursor)) {
      const c = L.pool[cursor];
      pen.rect(NEON.yellow, c.x - CURSOR_INSET, c.y - CURSOR_INSET, c.w + 2 * CURSOR_INSET, 1);
      pen.rect(NEON.yellow, c.x - CURSOR_INSET, c.y + c.h + CURSOR_INSET - 1, c.w + 2 * CURSOR_INSET, 1);
    }
    if (fb && !fb.correct && L.rail.length > placed.length) {
      const r = L.rail[placed.length];
      drawMark(pen, false, r.x + r.w - MARK_W - 1, r.y - MARK_LIFT, MARK_SCALE);
    }
    fx.draw(pen);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  return {
    view: scene.view,
    start() { /* the timer starts on the first active update */ },
    update(dtMs, active) {
      flashMs = Math.max(0, flashMs - dtMs);
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") pickBlock(a.index);
      else if (a.type === "move") cursor = Math.max(0, Math.min(logic.blockCount - 1, cursor + a.dx + a.dy * L.cols));
      else if (a.type === "confirm") pickBlock(cursor);
      else if (a.type === "point") {
        const b = L.pool.findIndex((r, i) => i < logic.blockCount && pointInRect(a, r));
        if (b >= 0) pickBlock(b);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "combo-chain", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
