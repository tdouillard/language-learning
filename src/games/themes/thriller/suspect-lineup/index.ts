import type { InputAction } from "../../../engine/input";
import { ErrorSpotLogic } from "../../../mechanics/error-spot/logic";
import type { ErrorSpotItem, GameContext, GameInstance } from "../../../types";
import { drawBar, drawFocus, drawMark, MARK_W } from "../_shared/draw";
import { NoirFx } from "../_shared/fx";
import { Focus, hitIndex } from "../_shared/layout";
import { buildBust, LOOKS } from "../_shared/people";
import { Hud, Scene } from "../_shared/scene";
import { TEXT_LIGHT, TEXT_PAPER } from "../_shared/palette";
import { buildBackdrop, buildPlate } from "./art";
import { buildLayout } from "./layout";
import type { SuspectTuning } from "./layout";

const isSpot = (i: { shape: string }): i is ErrorSpotItem => i.shape === "error-spot";
/** Step between suspect portraits so one line-up never shows the same face twice (5 portraits, up to 5 suspects). */
const LOOK_STRIDE = 2;

/** Several statements, one is wrong. Point at the suspect whose sentence has the error. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as SuspectTuning;
  const items = ctx.items.filter(isSpot);
  const optionCount = Math.max(...items.map((i) => i.sentences.length));
  const L = buildLayout(ctx.width, ctx.height, t, optionCount);
  const logic = new ErrorSpotLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new NoirFx(ctx.rng, !ctx.reducedMotion);
  const focus = new Focus();
  const s = new Scene();

  // ---- pre-rendered layers ----
  s.add(s.sprite(buildBackdrop(L)));
  const busts = LOOKS.map((look) => s.tex(buildBust(look)));
  const plate = s.tex(buildPlate(L.captions[0].w, L.captions[0].h));
  const views = L.slots.map((slot, i) => {
    const bust = s.sprite(busts[i % busts.length], L.busts[i].x, L.busts[i].y);
    const cap = L.captions[i];
    const sheet = s.sprite(plate, cap.x - 1, cap.y - 1);
    const label = s.wrapped(t.captionTextSize, TEXT_PAPER, cap.w - 2 * t.captionPad);
    label.anchor.set(0, 0.5);
    label.position.set(cap.x + t.captionPad, Math.round(cap.y + cap.h / 2));
    const num = s.text(t.cardNumberSize, TEXT_LIGHT);
    num.text = String(i + 1);
    /* Clear of the 1-px focus ring that is drawn `cardInset` inside the slot edge. */
    const numInset = t.cardInset * 2;
    num.position.set(slot.x + numInset, slot.y + numInset);
    s.add(bust, sheet, label, num);
    return { bust, sheet, label, num };
  });
  s.add(s.dyn); // per-frame layer: focus ring, marks, patience bar, sparks

  const hud = new Hud(s, ctx, t.hearts);

  // ---- state ----
  let clock = 0;
  let shown = -1;

  const refresh = () => {
    shown = logic.serial;
    focus.reset();
    views.forEach((v, i) => {
      const on = i < logic.sentences.length;
      v.bust.visible = v.sheet.visible = v.label.visible = v.num.visible = on;
      v.label.text = logic.sentences[i] ?? "";
      v.bust.texture = busts[(logic.serial + i * LOOK_STRIDE) % busts.length];
    });
  };

  const markSlot = (i: number, ok: boolean) => {
    const r = L.slots[i];
    drawMark(s.pen, ok, r.x + r.w - MARK_W - t.cardInset, r.y + t.cardInset, t.markScale);
  };

  const pick = (i: number) => {
    const ok = logic.choose(i);
    if (ok === null) return;
    const r = L.slots[i];
    fx.burst(r.x + r.w / 2, r.y + r.h / 2, ok);
  };

  const draw = () => {
    const fb = logic.feedback;
    const asking = logic.phase === "asking";
    views.forEach((v, i) => {
      const bob = ctx.reducedMotion ? 0 : Math.trunc(Math.sin(clock / t.bustBobMs + i) * t.bustBobPx);
      v.bust.y = L.busts[i].y + bob;
    });
    s.dyn.clear();
    if (asking && focus.active) drawFocus(s.pen, L.slots[focus.index], TEXT_LIGHT);
    if (fb) {
      if (fb.choice >= 0) markSlot(fb.choice, fb.correct);
      if (!fb.correct) markSlot(logic.wrong, true);
    }
    drawBar(s.pen, L.patience.x, L.patience.y, L.patience.w, L.patience.h,
      asking ? logic.patienceFraction : 0, logic.patienceFraction <= t.lowPatience);
    fx.draw(s.pen);
    hud.update(logic.hearts, logic.score.score);
  };

  return {
    view: s.view,
    start() { /* the line-up is open from here on; the countdown only animates */ },
    update(dtMs, active) {
      clock += dtMs;
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") pick(a.index);
      else if (a.type === "move") focus.move(a.dx, a.dy, logic.sentences.length);
      else if (a.type === "confirm") { if (focus.active) pick(focus.index); }
      else if (a.type === "point") {
        const i = hitIndex(L.slots.slice(0, logic.sentences.length), a);
        if (i >= 0) pick(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "suspect-lineup", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); s.destroy(); },
  };
}
