import { Graphics } from "pixi.js";
import type { Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { pointInRect } from "../../../engine/input";
import { MemoryLogic } from "../../../mechanics/memory/logic";
import type { GameContext, GameInstance, PairItem } from "../../../types";
import { boxFor, buildSky } from "../_shared/art-world";
import { C, RAMP } from "../_shared/palette";
import { Fx, SPARKS_OK } from "../../video-games/_shared/fx";
import { Hud, drawMark } from "../../video-games/_shared/hud";
import { Scene, setFitted } from "../../video-games/_shared/scene";
import { memoryLayout } from "./layout";
import type { MemoryTuning } from "./layout";

/** drawMark's backing box width in mark pixels. */
const MARK_W = 9;

const isPair = (i: { shape: string }): i is PairItem => i.shape === "pair";

/** Flip two cards: a word and its meaning are a match. Face-down cards hide the words. Memory has no lives, so the HUD shows no hearts. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as MemoryTuning;
  const items = ctx.items.filter(isPair);
  const L = memoryLayout(ctx.width, ctx.height, t);
  const logic = new MemoryLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const cw = L.cells[0].w;
  const ch = L.cells[0].h;

  scene.sprite(scene.tex(buildSky(ctx.width, ctx.height, L.hud, { ramp: RAMP.backdrop, dot: C.sky })));
  const tex = { down: scene.tex(boxFor(cw, ch, "bad")), up: scene.tex(boxFor(cw, ch, "idle")), matched: scene.tex(boxFor(cw, ch, "good")) };
  const cells = L.cells.map((r) => {
    const sp = scene.sprite(tex.down, r.x, r.y);
    const label: Text = scene.text(t.textSize, "#160c10");
    label.anchor.set(0.5);
    label.position.set(r.x + r.w / 2, r.y + r.h / 2);
    scene.view.addChild(label);
    return { sp, label };
  });
  const dyn = new Graphics();
  const pen = new Pen(dyn);
  scene.view.addChild(dyn);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: 0, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  const draw = () => {
    dyn.clear();
    cells.forEach((c, i) => {
      const card = logic.cards[i];
      c.sp.visible = c.label.visible = card !== undefined;
      if (!card) return;
      c.sp.texture = card.state === "matched" ? tex.matched : card.state === "up" ? tex.up : tex.down;
      setFitted(c.label, card.state === "down" ? "" : card.text, cw - 2 * t.textPad);
      // A matched pair gets a check; two face-up cards held while the board is locked are a mismatch: a cross.
      const verdict = card.state === "matched" ? true : card.state === "up" && logic.locked ? false : null;
      if (verdict !== null) {
        const r = L.cells[i];
        drawMark(pen, verdict, r.x + r.w - MARK_W * t.markScale - t.markInset + t.markScale, r.y + t.markInset + t.markScale, t.markScale);
      }
    });
    hud.update(0, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  return {
    view: scene.view,
    start() { /* the board is open from the countdown's end */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      for (const ev of logic.takeEvents()) {
        if (ev.type !== "match") continue;
        for (const idx of ev.cards) {
          const r = L.cells[idx];
          fx.burst(r.x + r.w / 2, r.y + r.h / 2, SPARKS_OK, t.sparksCorrect);
        }
      }
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") logic.flip(a.index);
      else if (a.type === "point") {
        const i = L.cells.findIndex((r) => pointInRect(a, r));
        if (i >= 0) logic.flip(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "villain-memory", itemResults: logic.finalResults(), score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
