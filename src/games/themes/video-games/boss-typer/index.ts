import { Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { extraKeys, keyboardRows, TyperLogic } from "../../../mechanics/typer/logic";
import type { TyperItem } from "../../../mechanics/typer/logic";
import type { GameContext, GameInstance, SpellItem } from "../../../types";
import { buildPlate } from "../_shared/art";
import { Fx, SPARKS_BAD, SPARKS_OK } from "../_shared/fx";
import { drawBar, drawMark, Hud } from "../_shared/hud";
import { NEON } from "../_shared/art";
import { Scene, setFitted } from "../_shared/scene";
import { buildArena, buildBoss } from "./art";
import { bossLayout } from "./layout";
import type { BossTuning } from "./layout";

const isSpell = (i: { shape: string }): i is SpellItem => i.shape === "spell";
const MARK_W = 9;
const SPACE_LABEL = "_";
/** Full sine cycles the boss makes over one hit shake. */
const SHAKE_CYCLES = 2;

/** Type the word the boss is hit with; each clean word damages it. A miss costs nothing, a timeout costs a heart. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as BossTuning;
  const spells = ctx.items.filter(isSpell);
  const items: TyperItem[] = spells.map((i) => ({ id: i.id, prompt: i.prompt, target: i.target }));
  const audioOf = new Map(spells.map((i) => [i.id, i.audio] as const));
  const portrait = ctx.height > ctx.width;
  const cols = portrait ? t.keyColsPortrait : t.keyColsLandscape;
  const rows = keyboardRows(extraKeys(items), cols);
  const word = Math.max(1, ...items.map((i) => i.target.trim().length));
  const L = bossLayout(ctx.width, ctx.height, t, word, rows);
  const logic = new TyperLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(ctx.rng, !ctx.reducedMotion);
  const scene = new Scene();
  const motion = ctx.reducedMotion ? 0 : 1;

  scene.sprite(scene.tex(buildArena(L)));
  const boss = scene.sprite(scene.tex(buildBoss()), L.boss.x, L.boss.y);
  boss.scale.set(t.bossScale);
  const dyn = new Graphics();
  const pen = new Pen(dyn);
  scene.sprite(scene.tex(buildPlate(L.sign.w, L.sign.h, "idle")), L.sign.x, L.sign.y);
  const prompt: Text = scene.text(11, "#ffffff");
  prompt.anchor.set(0.5);
  prompt.position.set(L.sign.x + L.sign.w / 2, L.sign.y + L.sign.h / 2);

  const slotTex = { idle: scene.tex(buildPlate(L.slots[0].w, L.slots[0].h, "idle")), good: scene.tex(buildPlate(L.slots[0].w, L.slots[0].h, "good")), bad: scene.tex(buildPlate(L.slots[0].w, L.slots[0].h, "bad")) };
  const slots = L.slots.map((r) => {
    const plate: Sprite = scene.sprite(slotTex.idle, r.x, r.y);
    const letter: Text = scene.text(9, "#ffffff");
    letter.anchor.set(0.5);
    letter.position.set(r.x + r.w / 2, r.y + r.h / 2);
    return { plate, letter };
  });

  const keyTex = { idle: scene.tex(buildPlate(L.keys[0][0].w, L.keys[0][0].h, "idle")), good: scene.tex(buildPlate(L.keys[0][0].w, L.keys[0][0].h, "good")) };
  const keys = L.keys.map((row, r) => row.map((k, c) => {
    const plate = scene.sprite(keyTex.idle, k.x, k.y);
    const label: Text = scene.text(9, "#ffffff");
    label.anchor.set(0.5);
    label.position.set(k.x + k.w / 2, k.y + k.h / 2);
    label.text = (rows[r][c] ?? "").toUpperCase();
    return { plate, label, char: rows[r][c] ?? "" };
  }));
  scene.view.addChild(dyn);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  let clock = 0;
  let shown = 0;
  let shakeMs = 0;
  let flashKey = -1;
  let flashMs = 0;
  let spoken = 0;
  let started = false;

  const hintCount = () => Math.floor(logic.word.length * t.hintFraction);

  const refresh = () => {
    shown = logic.serial;
    setFitted(prompt, logic.item.prompt, L.sign.w - 8);
    slots.forEach((s, i) => { s.plate.visible = s.letter.visible = i < logic.word.length; });
  };
  refresh();

  const speak = () => {
    const url = audioOf.get(logic.item.id);
    if (url) void ctx.audio.play({ url, text: logic.item.target, lang: ctx.lang });
  };

  const typeChar = (ch: string) => {
    const before = logic.typed;
    const verdict = logic.type(ch);
    if (verdict === "hit") {
      shakeMs = t.hitShakeMs;
      const s = L.slots[Math.min(before, L.slots.length - 1)];
      fx.burst(s.x + s.w / 2, s.y, SPARKS_OK, t.sparksCorrect);
    } else if (verdict === "miss") {
      const s = L.slots[Math.min(logic.typed, L.slots.length - 1)];
      fx.burst(s.x + s.w / 2, s.y, SPARKS_BAD, t.sparksWrong);
    }
    if (verdict) {
      const k = keys.flat().findIndex((x) => x.char.toLowerCase() === ch.toLowerCase());
      flashKey = k;
      flashMs = t.keyFlashMs;
    }
  };

  const draw = () => {
    const fb = logic.feedback;
    const bob = Math.trunc(Math.sin(clock / t.bossBobMs) * t.bossIdleBobPx) * motion;
    const shake = shakeMs > 0 ? Math.round(Math.sin((shakeMs / t.hitShakeMs) * Math.PI * SHAKE_CYCLES) * t.hitShakePx * motion) : 0;
    boss.position.set(L.boss.x + shake, L.boss.y + bob);
    const typed = logic.typed;
    const hints = hintCount();
    slots.forEach((s, i) => {
      if (i >= logic.word.length) return;
      const state = fb ? (fb.correct ? slotTex.good : slotTex.bad) : slotTex.idle;
      s.plate.texture = state;
      const ch = logic.word[i] === " " ? SPACE_LABEL : logic.word[i];
      if (i < typed) { s.letter.text = ch.toUpperCase(); s.letter.alpha = 1; }
      else if (i < hints) { s.letter.text = ch.toUpperCase(); s.letter.alpha = 0.4; }
      else { s.letter.text = ""; s.letter.alpha = 1; }
    });
    keys.flat().forEach((k, idx) => { k.plate.texture = idx === flashKey && flashMs > 0 ? keyTex.good : keyTex.idle; });
    dyn.clear();
    drawBar(pen, L.hp.x, L.hp.y, L.hp.w, L.hp.h, logic.hp / t.bossHp, NEON.red);
    if (fb) drawMark(pen, fb.correct, L.sign.x + L.sign.w - MARK_W - t.markInset, L.sign.y + t.markInset, t.markScale);
    fx.draw(pen);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  return {
    view: scene.view,
    start() { started = true; },
    update(dtMs, active) {
      clock += dtMs;
      shakeMs = Math.max(0, shakeMs - dtMs);
      flashMs = Math.max(0, flashMs - dtMs);
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) { refresh(); flashKey = -1; }
      if (active && started && spoken !== logic.serial) { spoken = logic.serial; speak(); }
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "char") typeChar(a.char);
      else if (a.type === "point") {
        for (let r = 0; r < L.keys.length; r++) {
          for (let c = 0; c < L.keys[r].length; c++) {
            if (pointInRect(a, L.keys[r][c]) && keys[r][c].char !== "") { typeChar(keys[r][c].char); return; }
          }
        }
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "boss-typer", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
