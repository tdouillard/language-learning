import type { InputAction } from "../../../engine/input";
import { TimedChoiceLogic } from "../../../mechanics/timed-choice/logic";
import type { ChoiceItem, GameContext, GameInstance } from "../../../types";
import { drawBar, drawFocus, drawMark, MARK_W } from "../_shared/draw";
import { NoirFx } from "../_shared/fx";
import { Focus, hitIndex } from "../_shared/layout";
import { Hud, Scene } from "../_shared/scene";
import { TEXT_LIGHT, TEXT_PAPER } from "../_shared/palette";
import { buildBackdrop, buildNote, buildTile, buildWire, cutPoint } from "./art";
import { buildLayout } from "./layout";
import type { WireDefuseTuning } from "./layout";

const isChoice = (i: { shape: string }): i is ChoiceItem => i.shape === "choice";

/** Grammar prompt on a note; each option is a wire. Cut the right one before the fuse burns out. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as WireDefuseTuning;
  const items = ctx.items.filter(isChoice);
  const optionCount = Math.max(...items.map((i) => i.options.length));
  const L = buildLayout(ctx.width, ctx.height, t, optionCount);
  const logic = new TimedChoiceLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new NoirFx(ctx.rng, !ctx.reducedMotion);
  const focus = new Focus();
  const s = new Scene();

  // ---- pre-rendered layers ----
  s.add(s.sprite(buildBackdrop(L)));
  s.add(s.sprite(s.tex(buildNote(L.note.w, L.note.h)), L.note.x - 1, L.note.y - 1));
  const prompt = s.wrapped(t.noteTextSize, TEXT_PAPER, L.note.w - 2 * t.textPad);
  prompt.position.set(L.note.x + t.textPad, L.note.y + t.textPad);
  s.add(prompt);
  const intact = L.wires.map((_, i) => s.sprite(buildWire(L, i, t, false)));
  const severed = L.wires.map((_, i) => s.sprite(buildWire(L, i, t, true)));
  s.add(...intact, ...severed);

  const tileTex = s.tex(buildTile(L.tiles[0].w, L.tiles[0].h));
  const tiles = L.tiles.map((c, i) => {
    const sheet = s.sprite(tileTex, c.x - 1, c.y - 1);
    const label = s.wrapped(t.tileTextSize, TEXT_LIGHT, c.w - 2 * t.tileTextPad);
    label.anchor.set(0, 0.5);
    label.position.set(c.x + t.tileTextPad, Math.round(c.y + c.h / 2));
    const num = s.text(t.cardNumberSize, TEXT_LIGHT);
    num.text = String(i + 1);
    num.position.set(c.x + t.cardInset, c.y + t.cardInset);
    s.add(sheet, label, num);
    return { sheet, label, num };
  });
  s.add(s.dyn); // per-frame layer: focus ring, marks, fuse, sparks

  const hud = new Hud(s, ctx, t.hearts);

  // ---- state ----
  let spoken = 0;
  let shown = -1;
  let started = false;

  const speak = () => {
    const item = logic.item;
    if (item.audio) void ctx.audio.play({ url: item.audio, text: item.prompt, lang: ctx.lang });
  };

  const refresh = () => {
    shown = logic.serial;
    focus.reset();
    prompt.text = logic.item.prompt;
    tiles.forEach((v, i) => {
      const opt = logic.options[i];
      const on = opt !== undefined;
      v.sheet.visible = v.label.visible = v.num.visible = on;
      v.label.text = opt ?? "";
    });
    intact.forEach((w, i) => { w.visible = i < logic.options.length; });
    severed.forEach((w) => { w.visible = false; });
  };

  const markTile = (i: number, ok: boolean) => {
    const c = L.tiles[i];
    drawMark(s.pen, ok, c.x + c.w - MARK_W - t.cardInset, c.y + t.cardInset, t.markScale);
  };

  const pick = (i: number) => {
    const ok = logic.choose(i);
    if (ok === null) return;
    intact[i].visible = false;
    severed[i].visible = true;
    const [x, y] = cutPoint(L, i, t);
    fx.burst(x, y, ok);
  };

  const draw = () => {
    const fb = logic.feedback;
    const asking = logic.phase === "asking";
    s.dyn.clear();
    if (asking && focus.active) drawFocus(s.pen, L.tiles[focus.index], TEXT_LIGHT);
    if (fb) {
      if (fb.choice >= 0) markTile(fb.choice, fb.correct);
      if (!fb.correct) markTile(logic.answer, true);
    }
    drawBar(s.pen, L.fuse.x, L.fuse.y, L.fuse.w, L.fuse.h,
      asking ? logic.fuseFraction : 0, logic.fuseFraction <= t.lowFuse);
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
      if (a.type === "select") pick(a.index);
      else if (a.type === "move") focus.move(a.dx, a.dy, logic.options.length);
      else if (a.type === "confirm") { if (focus.active) pick(focus.index); }
      else if (a.type === "point") {
        const i = hitIndex(L.tiles.slice(0, logic.options.length), a);
        if (i >= 0) pick(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "wire-defuse", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); s.destroy(); },
  };
}
