import { Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { CatcherLogic } from "../../../mechanics/catcher/logic";
import type { GameContext, GameInstance, SpellItem } from "../../../types";
import { buildHeroBust } from "../_shared/art-actors";
import { boxFor, buildSky } from "../_shared/art-world";
import { C, RAMP } from "../_shared/palette";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../../video-games/_shared/fx";
import { drawBar, drawMark, Hud } from "../../video-games/_shared/hud";
import { Scene } from "../../video-games/_shared/scene";
import { rescueLayout } from "./layout";
import type { RescueTuning } from "./layout";

const isSpell = (i: { shape: string }): i is SpellItem => i.shape === "spell";
const SKIP = " -'’.";
/** drawMark's backing box in mark pixels. */
const MARK_W = 9;
const MARK_H = 7;

/** Letters fall in lanes; move the hero under the letter you need next to spell the word. Wrong letters cost a heart. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as RescueTuning;
  const items = ctx.items.filter(isSpell);
  const portrait = ctx.height > ctx.width;
  const lanes = portrait ? t.lanesPortrait : t.lanesLandscape;
  const letters = Math.max(...items.map((i) => i.target.length));
  const L = rescueLayout(ctx.width, ctx.height, t, lanes, letters);
  const logic = new CatcherLogic(items, lanes, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const dyn = new Graphics();
  const pen = new Pen(dyn);

  scene.sprite(scene.tex(buildSky(ctx.width, ctx.height, L.hud, { ramp: RAMP.backdrop, dot: C.sky })));
  const tileTex = scene.tex(boxFor(L.tile, L.tile, "idle"));
  const slotTex = { idle: scene.tex(boxFor(L.progress[0].w, L.progress[0].h, "idle")), good: scene.tex(boxFor(L.progress[0].w, L.progress[0].h, "good")) };
  const slots = L.progress.map((r) => {
    const sp: Sprite = scene.sprite(slotTex.idle, r.x, r.y);
    const label: Text = scene.text(t.progressSlotH - 2, "#160c10");
    label.anchor.set(0.5);
    label.position.set(r.x + r.w / 2, r.y + r.h / 2);
    scene.view.addChild(label);
    return { sp, label };
  });
  const heroTex = scene.tex(buildHeroBust("idle"));
  const hero: Sprite = scene.sprite(heroTex, 0, L.catchY);
  hero.scale.set(t.heroScale);
  const tilePool: { sp: Sprite; label: Text }[] = [];
  const tileFor = (i: number) => {
    if (!tilePool[i]) {
      const sp = scene.sprite(tileTex);
      const label: Text = scene.text(t.progressSlotH - 2, "#160c10");
      label.anchor.set(0.5);
      scene.view.addChild(label);
      tilePool[i] = { sp, label };
    }
    return tilePool[i];
  };
  scene.view.addChild(dyn);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  let shown = 0;
  let flash: { ok: boolean; lane: number; msLeft: number } | null = null;

  const refresh = () => {
    shown = logic.serial;
    slots.forEach((s, i) => { s.sp.visible = s.label.visible = i < logic.item.target.length; });
  };
  refresh();

  const draw = () => {
    const target = logic.item.target;
    const progress = logic.progress;
    slots.forEach((s, i) => {
      if (!s.sp.visible) return;
      const done = i < progress;
      s.sp.texture = done ? slotTex.good : slotTex.idle;
      const ch = target[i] ?? "";
      s.label.text = done && !SKIP.includes(ch) ? ch.toUpperCase() : "";
    });
    const placed = new Set<number>();
    logic.letters.forEach((l, k) => {
      placed.add(k);
      const tile = tileFor(k);
      const x = l.lane * L.laneW + Math.floor((L.laneW - L.tile) / 2);
      const y = L.laneTop + Math.round(l.y * (L.catchY - L.laneTop));
      tile.sp.visible = tile.label.visible = true;
      tile.sp.position.set(x, y);
      tile.label.text = l.char.toUpperCase();
      tile.label.position.set(x + L.tile / 2, y + L.tile / 2);
    });
    tilePool.forEach((tile, k) => { if (!placed.has(k)) tile.sp.visible = tile.label.visible = false; });
    const r = L.hero(logic.lane);
    hero.position.set(r.x, r.y);
    dyn.clear();
    drawBar(pen, 0, L.hud + 1, ctx.width, 2, logic.timeFraction, C.white);
    // Check / cross over the hero for a moment after each catch: correctness is never colour alone.
    if (flash) {
      const m = L.hero(flash.lane);
      const w = MARK_W * t.markScale;
      drawMark(pen, flash.ok, Math.round(m.x + (m.w - w) / 2) + t.markScale, m.y - MARK_H * t.markScale - t.markLift + t.markScale, t.markScale);
    }
    fx.draw(pen);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  return {
    view: scene.view,
    start() { /* letters start falling on the first active update */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      for (const ev of logic.takeEvents()) {
        if (ev.type !== "catch") continue;
        const r = L.hero(ev.lane);
        fx.burst(r.x + r.w / 2, r.y, ev.ok ? SPARKS_OK : SPARKS_BAD, ev.ok ? t.sparksCorrect : t.sparksWrong);
        flash = { ok: ev.ok, lane: ev.lane, msLeft: t.markMs };
      }
      if (flash) { flash.msLeft -= dtMs; if (flash.msLeft <= 0) flash = null; }
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "move") logic.step(a.dx);
      else if (a.type === "select") logic.moveTo(a.index);
      else if (a.type === "point") logic.moveTo(Math.floor(a.x / L.laneW));
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "letter-rescue", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
