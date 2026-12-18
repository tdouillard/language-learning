import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { DialsLogic } from "../../../mechanics/dials/logic";
import type { GameContext, GameInstance, SpellItem } from "../../../types";
import { drawBar, drawMark, icon, ARROW_DOWN, ARROW_UP, LOCK, MARK_W } from "../_shared/draw";
import { buildPanel } from "../_shared/art";
import { NoirFx } from "../_shared/fx";
import { NAVY, PAPER, STEEL, TEXT_DIM, TEXT_LIGHT, TEXT_PAPER } from "../_shared/palette";
import { Hud, Scene } from "../_shared/scene";
import { buildBackdrop } from "./art";
import { buildLayout } from "./layout";
import type { VaultTuning } from "./layout";

const isSpell = (i: { shape: string }): i is SpellItem => i.shape === "spell";
/** Spelled-out letters of a locked (fixed) character sit slightly dimmer, so the player can tell them from dials. */
const LOCKED_ALPHA = 0.6;

/** Spell the target by turning one dial per letter, then pull the lever. Audio plays the word when available. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as VaultTuning;
  const items = ctx.items.filter(isSpell);
  const dialCount = Math.max(...items.map((i) => [...i.target].length));
  const L = buildLayout(ctx.width, ctx.height, t, dialCount);
  const logic = new DialsLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new NoirFx(ctx.rng, !ctx.reducedMotion);
  const s = new Scene();

  // ---- pre-rendered layers ----
  s.add(s.sprite(buildBackdrop(L)));
  s.add(s.sprite(s.tex(buildPanel(L.note.w, L.note.h, PAPER)), L.note.x - 1, L.note.y - 1));
  const prompt = s.wrapped(t.noteTextSize, TEXT_PAPER, L.note.w - 2 * t.textPad);
  prompt.position.set(L.note.x + t.textPad, L.note.y + t.textPad);
  s.add(prompt);
  s.add(s.sprite(s.tex(buildPanel(L.vault.w, L.vault.h, STEEL)), L.vault.x - 1, L.vault.y - 1));

  const dialPlate = s.tex(buildPanel(L.dials[0].w, L.dials[0].h, NAVY));
  const dials = L.dials.map((r) => {
    const plate = s.sprite(dialPlate, r.x - 1, r.y - 1);
    const letter = s.text(t.dialTextSize, TEXT_LIGHT);
    letter.anchor.set(0.5);
    letter.position.set(r.x + r.w / 2, r.y + r.h / 2);
    s.add(plate, letter);
    return { plate, letter };
  });
  const arrowUp = s.sprite(s.tex(icon(ARROW_UP)));
  const arrowDown = s.sprite(s.tex(icon(ARROW_DOWN)));
  arrowUp.scale.set(t.arrowScale);
  arrowDown.scale.set(t.arrowScale);
  const lock = s.sprite(s.tex(icon(LOCK)));
  lock.scale.set(t.iconScale);
  lock.position.set(L.lever.x + Math.floor((L.lever.w - lock.width) / 2), L.lever.y + Math.floor((L.lever.h - lock.height) / 2));
  s.add(arrowUp, arrowDown, lock);
  s.add(s.dyn); // per-frame layer: cursor arrows, check marks, attempt pips, patience bar, sparks
  const hud = new Hud(s, ctx, t.hearts);

  // ---- state ----
  let spoken = 0;
  let shown = -1;
  let started = false;

  const speak = () => {
    const item = logic.item;
    if (item.audio) void ctx.audio.play({ url: item.audio, text: item.target, lang: ctx.lang });
  };

  const refresh = () => {
    shown = logic.serial;
    prompt.text = logic.item.prompt;
    dials.forEach((d, i) => { d.plate.visible = d.letter.visible = i < logic.count; });
  };

  const submit = () => {
    const check = logic.submit();
    if (check) fx.burst(L.lever.x + L.lever.w / 2, L.lever.y + L.lever.h / 2, check.every(Boolean));
  };

  const placeArrows = (i: number) => {
    const r = L.dials[i];
    const cx = r.x + r.w / 2;
    arrowUp.position.set(cx - arrowUp.width / 2, r.y - t.arrowGap - arrowUp.height);
    arrowDown.position.set(cx - arrowDown.width / 2, r.y + r.h + t.arrowGap);
  };

  const draw = () => {
    const turning = logic.phase === "turning";
    const n = logic.count; // dials beyond this word's length are hidden (see refresh)
    dials.forEach((d, i) => {
      if (i >= n) return;
      const text = logic.letterAt(i);
      if (d.letter.text !== text) d.letter.text = text;
      d.letter.alpha = logic.locked[i] ? LOCKED_ALPHA : 1;
    });
    const cursorOpen = turning && !logic.locked[logic.cursor];
    arrowUp.visible = arrowDown.visible = cursorOpen;
    if (cursorOpen) placeArrows(logic.cursor);
    s.dyn.clear();
    L.pips.forEach((p, i) => s.pen.rect(i < logic.attemptsLeft ? TEXT_LIGHT : TEXT_DIM, p.x, p.y, p.w, p.h));
    const check = logic.check;
    const reveal = logic.phase === "feedback";
    L.dials.forEach((r, i) => {
      if (i >= n || logic.locked[i]) return;
      const ok = reveal ? logic.solved : check ? check[i] : null;
      if (ok !== null) drawMark(s.pen, ok, r.x + r.w / 2 - MARK_W / 2, r.y + r.h + t.markGapY, t.markScale);
    });
    drawBar(s.pen, L.patience.x, L.patience.y, L.patience.w, L.patience.h,
      turning ? logic.patienceFraction : 0, logic.patienceFraction <= t.lowPatience);
    fx.draw(s.pen);
    hud.update(logic.hearts, logic.score.score);
  };

  return {
    view: s.view,
    start() { started = true; },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      if (active && started && spoken !== logic.serial) { spoken = logic.serial; speak(); }
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") logic.selectDial(a.index);
      else if (a.type === "move") {
        if (a.dx !== 0) logic.moveCursor(a.dx);
        if (a.dy !== 0) logic.rotate(logic.cursor, a.dy < 0 ? 1 : -1);
      } else if (a.type === "char") logic.setChar(a.char);
      else if (a.type === "confirm") submit();
      else if (a.type === "point") {
        if (pointInRect(a, L.lever)) { submit(); return; }
        const i = L.dials.findIndex((r) => pointInRect(a, r));
        if (i >= 0) {
          logic.selectDial(i);
          logic.rotate(i, a.y < L.dials[i].y + L.dials[i].h / 2 ? 1 : -1);
        }
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "vault-cracker", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); s.destroy(); },
  };
}
