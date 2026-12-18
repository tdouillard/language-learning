import type { InputAction } from "../../../engine/input";
import { ListenPickLogic } from "../../../mechanics/listen-pick/logic";
import type { GameContext, GameInstance, ListenChooseItem } from "../../../types";
import { Captions } from "../../_shared/captions";
import { drawBar, drawFocus, drawMark, MARK_W } from "../_shared/draw";
import { NoirFx } from "../_shared/fx";
import { Focus, hitIndex } from "../_shared/layout";
import { buildBust, LOOKS } from "../_shared/people";
import { Hud, Scene } from "../_shared/scene";
import { TEXT_LIGHT, TEXT_PAPER } from "../_shared/palette";
import { buildBackdrop, buildCardPanel, buildSpeech } from "./art";
import { buildLayout } from "./layout";
import type { InterrogationTuning } from "./layout";

/** Shown in the bubble while the word is still hidden. */
const HIDDEN_WORD = "...";

const isListen = (i: { shape: string }): i is ListenChooseItem => i.shape === "listen-choose";

/** Witness says a word; the player picks what was said. The word stays hidden until the answer. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as InterrogationTuning;
  const items = ctx.items.filter(isListen);
  const optionCount = Math.max(...items.map((i) => i.options.length));
  const L = buildLayout(ctx.width, ctx.height, t, optionCount);
  const logic = new ListenPickLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new NoirFx(ctx.rng, !ctx.reducedMotion);
  const focus = new Focus();
  const captions = new Captions();
  const s = new Scene();

  // ---- pre-rendered layers ----
  s.add(s.sprite(buildBackdrop(L, t)));
  const busts = LOOKS.map((look) => s.tex(buildBust(look)));
  const witness = s.sprite(busts[0], L.bust.x, L.bust.y);
  s.add(witness);
  s.add(s.sprite(s.tex(buildSpeech(L.bubble.w, L.bubble.h, t.bubbleTailX)), L.bubble.x - 1, L.bubble.y - 1));
  const speech = s.wrapped(t.cardTextSize, TEXT_PAPER, L.bubble.w - 2 * t.textPad);
  speech.position.set(L.bubble.x + t.textPad, L.bubble.y + t.textPad);
  s.add(speech);

  const panel = s.tex(buildCardPanel(L.cards[0].w, L.cards[0].h));
  const cards = L.cards.map((c, i) => {
    const sheet = s.sprite(panel, c.x - 1, c.y - 1);
    const label = s.wrapped(t.cardTextSize, TEXT_PAPER, c.w - 2 * t.cardTextPad);
    label.anchor.set(0, 0.5);
    label.position.set(c.x + t.cardTextPad, Math.round(c.y + c.h / 2));
    const num = s.text(t.cardNumberSize, TEXT_PAPER);
    num.text = String(i + 1);
    num.position.set(c.x + t.cardInset, c.y + t.cardInset);
    s.add(sheet, label, num);
    return { sheet, label, num };
  });
  s.add(s.dyn); // per-frame layer: focus ring, marks, patience bar, sparks

  const hud = new Hud(s, ctx, t.hearts);

  // ---- state ----
  let clock = 0;
  let spoken = 0;
  let shown = -1;
  let started = false;

  const speak = () => { void captions.speak(ctx.audio, { url: logic.item.audio, text: logic.item.text, lang: ctx.lang }); };

  const refresh = () => {
    const item = logic.item;
    shown = logic.serial;
    captions.reset();
    focus.reset();
    witness.texture = busts[logic.serial % busts.length];
    cards.forEach((v, i) => {
      const opt = item.options[i];
      const on = opt !== undefined;
      v.sheet.visible = v.label.visible = v.num.visible = on;
      v.label.text = opt?.label ?? "";
    });
  };

  const markCard = (i: number, ok: boolean) => {
    const c = L.cards[i];
    drawMark(s.pen, ok, c.x + c.w - MARK_W - t.cardInset, c.y + t.cardInset, t.markScale);
  };

  const pick = (i: number) => {
    const ok = logic.choose(i);
    if (ok === null) return;
    captions.outcome(ok, logic.item.options[logic.item.answer]?.label);
    const c = L.cards[i];
    fx.burst(c.x + c.w / 2, c.y + c.h / 2, ok);
    if (!ok) speak(); // wrong: hear the word again while the answer is revealed
  };

  const draw = () => {
    const fb = logic.feedback;
    const asking = logic.phase === "asking";
    const bob = ctx.reducedMotion ? 0 : Math.trunc(Math.sin(clock / t.bustBobMs) * t.bustBobPx);
    witness.y = L.bust.y + bob;
    s.dyn.clear();
    if (asking && focus.active) drawFocus(s.pen, L.cards[focus.index], TEXT_LIGHT);
    if (fb) {
      if (fb.choice >= 0) markCard(fb.choice, fb.correct);
      if (!fb.correct) markCard(logic.item.answer, true);
    }
    drawBar(s.pen, L.patience.x, L.patience.y, L.patience.w, L.patience.h,
      asking ? logic.patienceFraction : 0, logic.patienceFraction <= t.lowPatience);
    fx.draw(s.pen);
    hud.update(logic.hearts, logic.score.score);
  };

  return {
    view: s.view,
    start() { started = true; },
    update(dtMs, active) {
      clock += dtMs;
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) refresh();
      const want = logic.phase === "asking" && !captions.silent ? HIDDEN_WORD : logic.item.text;
      if (speech.text !== want) speech.text = want;
      if (active && started && spoken !== logic.serial) { spoken = logic.serial; speak(); }
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") pick(a.index);
      else if (a.type === "move") focus.move(a.dx, a.dy, logic.item.options.length);
      else if (a.type === "confirm") { if (focus.active) pick(focus.index); }
      else if (a.type === "point") {
        const i = hitIndex(L.cards.slice(0, logic.item.options.length), a);
        if (i >= 0) pick(i);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "interrogation", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); captions.destroy(); s.destroy(); },
  };
}
