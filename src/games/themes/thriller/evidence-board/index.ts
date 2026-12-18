import type { Sprite } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { ConnectLogic } from "../../../mechanics/connect/logic";
import type { GameContext, GameInstance, PairItem } from "../../../types";
import { drawFocus, drawMark, MARK_H, MARK_W } from "../_shared/draw";
import { NoirFx } from "../_shared/fx";
import { Focus, hitIndex, wrapIndex } from "../_shared/layout";
import { TEXT_LIGHT, TEXT_PAPER } from "../_shared/palette";
import { Hud, Scene } from "../_shared/scene";
import { buildBackdrop, buildClue, buildMatch, buildString } from "./art";
import { buildLayout, stringEnds } from "./layout";
import type { EvidenceTuning } from "./layout";

const isPair = (i: { shape: string }): i is PairItem => i.shape === "pair";
/** Linked cards are dimmed so the open ones stand out. */
const LINKED_ALPHA = 0.45;

/** Tap a clue, then its match, to pin a string between them. A wrong string costs a heart. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as EvidenceTuning;
  const items = ctx.items.filter(isPair);
  const rows = Math.min(t.pairsPerRound, items.length);
  const L = buildLayout(ctx.width, ctx.height, t, rows);
  const logic = new ConnectLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new NoirFx(ctx.rng, !ctx.reducedMotion);
  const cursor = new Focus(); // keyboard position: index = row, side from `cursorSide`
  let cursorSide: 0 | 1 = 0;
  const s = new Scene();

  // ---- pre-rendered layers ----
  s.add(s.sprite(buildBackdrop(L)));
  const clue = L.left[0];
  const clueTex = s.tex(buildClue(clue.w, clue.h));
  const matchTex = s.tex(buildMatch(clue.w, clue.h));
  const card = (r: { x: number; y: number; w: number; h: number }, tex: typeof clueTex, fill: string) => {
    const sheet = s.sprite(tex, r.x - 1, r.y - 1);
    const label = s.wrapped(t.cardTextSize, fill, r.w - 2 * t.cardTextPad);
    label.anchor.set(0, 0.5);
    label.position.set(r.x + t.cardTextPad, Math.round(r.y + r.h / 2));
    s.add(sheet, label);
    return { sheet, label };
  };
  const leftViews = L.left.map((r) => card(r, clueTex, TEXT_PAPER));
  const rightViews = L.right.map((r) => card(r, matchTex, TEXT_LIGHT));
  s.add(s.dyn); // per-frame layer: focus rings, sparks
  const strings = new Map<string, Sprite>();
  const hud = new Hud(s, ctx, t.hearts);

  // ---- state ----
  let shownRound = -1;

  const refresh = () => {
    shownRound = logic.round;
    logic.left.forEach((c, i) => { leftViews[i].label.text = c.text; });
    logic.right.forEach((c, i) => { rightViews[i].label.text = c.text; });
  };

  /** Strings are built once per pair and then only shown or hidden. */
  const stringFor = (key: string, l: number, r: number, bad: boolean): Sprite => {
    let sp = strings.get(key);
    if (!sp) {
      sp = s.sprite(buildString(L, l, r, t, bad));
      s.view.addChildAt(sp, 1); // above the backdrop, below the cards
      strings.set(key, sp);
    }
    return sp;
  };

  const pickAt = (side: 0 | 1, index: number) => {
    const outcome = logic.pick(side, index);
    if (outcome !== "linked" && outcome !== "wrong") return;
    const sel = logic.wrongLink; // only set for "wrong"; for "linked" the last link is the one just made
    const last = logic.links[logic.links.length - 1];
    const l = outcome === "wrong" && sel ? sel.l : last.l;
    const r = outcome === "wrong" && sel ? sel.r : last.r;
    const { from, to } = stringEnds(L, l, r);
    fx.burst((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, outcome === "linked");
  };

  const hitCard = (p: { x: number; y: number }): { side: 0 | 1; index: number } | null => {
    const li = hitIndex(L.left, p);
    if (li >= 0) return { side: 0, index: li };
    const ri = hitIndex(L.right, p);
    return ri >= 0 ? { side: 1, index: ri } : null;
  };

  const draw = () => {
    s.dyn.clear();
    leftViews.forEach((v, i) => { v.sheet.alpha = v.label.alpha = logic.isLinked(0, i) ? LINKED_ALPHA : 1; });
    rightViews.forEach((v, i) => { v.sheet.alpha = v.label.alpha = logic.isLinked(1, i) ? LINKED_ALPHA : 1; });
    strings.forEach((sp) => { sp.visible = false; });
    for (const k of logic.links) stringFor(`g${k.l}-${k.r}`, k.l, k.r, false).visible = true;
    const w = logic.wrongLink;
    if (w) stringFor(`b${w.l}-${w.r}`, w.l, w.r, true).visible = true;
    // A check on every linked string and a cross on the wrong one: the string colour is never the only cue.
    const markString = (l: number, r: number, ok: boolean) => {
      const { from, to } = stringEnds(L, l, r);
      drawMark(s.pen, ok, Math.round((from[0] + to[0] - MARK_W * t.markScale) / 2), Math.round((from[1] + to[1] - MARK_H * t.markScale) / 2), t.markScale);
    };
    for (const k of logic.links) markString(k.l, k.r, true);
    if (w) markString(w.l, w.r, false);
    const sel = logic.selected;
    if (sel) drawFocus(s.pen, (sel.side === 0 ? L.left : L.right)[sel.index], TEXT_LIGHT);
    if (cursor.active && logic.phase === "play") drawFocus(s.pen, (cursorSide === 0 ? L.left : L.right)[cursor.index], TEXT_LIGHT);
    fx.draw(s.pen);
    hud.update(logic.hearts, logic.score.score);
  };

  return {
    view: s.view,
    start() { /* open from the countdown's end */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      if (shownRound !== logic.round) refresh();
      fx.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") {
        if (a.index < rows) pickAt(0, a.index);
        else if (a.index < 2 * rows) pickAt(1, a.index - rows);
      } else if (a.type === "move") {
        if (a.dx !== 0) cursorSide = a.dx < 0 ? 0 : 1;
        if (a.dy !== 0) cursor.index = wrapIndex(cursor.index + a.dy, rows);
        cursor.active = true;
      } else if (a.type === "confirm") {
        if (cursor.active) pickAt(cursorSide, cursor.index);
      } else if (a.type === "point") {
        const hit = hitCard(a);
        if (hit) pickAt(hit.side, hit.index);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "evidence-board", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); s.destroy(); },
  };
}
