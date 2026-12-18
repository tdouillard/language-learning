import { Container, Graphics } from "pixi.js";
import type { Sprite, Text } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { ArrangeLogic } from "../../../mechanics/shuffle/arrange";
import type { GameContext, GameInstance, SequenceItem } from "../../../types";
import { boxFor, buildBadge, buildBox, buildSky } from "../_shared/art-world";
import { C, MOOD_RAMP, RAMP } from "../_shared/palette";
import { drawBar, Hud } from "../../video-games/_shared/hud";
import { Scene, setFitted } from "../../video-games/_shared/scene";
import { buildArt, buildCursor, buildEmptySlot, buildMark, buildPanel } from "./art";
import { panelLayout } from "./layout";
import type { PanelTuning } from "./layout";

const isSequence = (i: { shape: string }): i is SequenceItem => i.shape === "sequence";
const ART_KINDS = 4;
const TWO_PI = Math.PI * 2;

interface PanelView {
  group: Container; frame: Sprite; empty: Sprite; art: Sprite; caption: Sprite; text: Text; badge: Sprite; num: Text; mark: Sprite;
}

/**
 * Comic-page "put the panels in order": tap the word chips to fill the numbered panels (tap a panel to take back from it).
 * Result icons (check / cross) sit on every panel, so colour is never the only signal. Rules live in ArrangeLogic.
 */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as PanelTuning;
  const items = ctx.items.filter(isSequence);
  const n = Math.max(...items.map((i) => i.tokens.length));
  const L = panelLayout(ctx.width, ctx.height, t, n);
  const logic = new ArrangeLogic(items, t, ctx.scoring, ctx.rng);
  const scene = new Scene();
  const pw = L.panels[0].w;
  const ph = L.panels[0].h;
  const cw = L.chips[0].w;

  scene.sprite(scene.tex(buildSky(ctx.width, ctx.height, L.hud, { ramp: MOOD_RAMP.idle, dot: C.white })));
  const tex = {
    idle: scene.tex(buildPanel(pw, ph, "idle")), good: scene.tex(buildPanel(pw, ph, "good")), bad: scene.tex(buildPanel(pw, ph, "bad")),
    empty: scene.tex(buildEmptySlot(pw, ph)), chip: scene.tex(boxFor(cw, t.chipH, "idle")),
    caption: scene.tex(buildBox(pw - 2 * t.captionInset - 3, t.captionH, RAMP.paper, false)),
    badge: scene.tex(buildBadge(t.badgeSize)), ok: scene.tex(buildMark(true)), bad_: scene.tex(buildMark(false)),
    cursor: scene.tex(buildCursor(cw, t.chipH)),
  };
  const arts = Array.from({ length: ART_KINDS }, (_, k) => scene.tex(buildArt(k, t.artSize)));

  const panels: PanelView[] = L.panels.map((r, k) => {
    const group = new Container();
    group.position.set(r.x, r.y);
    scene.view.addChild(group);
    const frame = scene.sprite(tex.idle, 0, 0, group);
    const empty = scene.sprite(tex.empty, 0, 0, group);
    const artY = Math.round((ph - t.captionH - t.captionInset - t.artSize) / 2) + t.artGap;
    const art = scene.sprite(arts[k % ART_KINDS], Math.round((pw - t.artSize) / 2), artY, group);
    const caption = scene.sprite(tex.caption, t.captionInset, ph - t.captionH - t.captionInset, group);
    const text = scene.text(t.captionTextSize, C.ink, group);
    text.anchor.set(0.5);
    text.position.set(pw / 2, ph - t.captionInset - t.captionH / 2);
    const badge = scene.sprite(tex.badge, -1, -1, group);
    const num = scene.text(t.badgeTextSize, C.ink, group);
    num.anchor.set(0.5);
    num.text = String(k + 1);
    num.position.set(t.badgeSize / 2, t.badgeSize / 2);
    const mark = scene.sprite(tex.ok, pw - tex.ok.width - 1, 1, group);
    return { group, frame, empty, art, caption, text, badge, num, mark };
  });
  const chips = L.chips.map((r) => {
    const sp = scene.sprite(tex.chip, r.x, r.y);
    const label = scene.text(t.chipTextSize, C.ink);
    label.anchor.set(0.5);
    label.position.set(r.x + r.w / 2, r.y + r.h / 2);
    return { sp, label };
  });
  const cursor = scene.sprite(tex.cursor);
  cursor.visible = false;
  const dyn = new Graphics();
  scene.view.addChild(dyn);
  const pen = new Pen(dyn);
  const hud = new Hud(scene, { width: ctx.width, lang: ctx.lang, hearts: t.hearts, hudHeight: t.hudHeight, maxBarWidth: t.timerBarWidth });

  const poolCols = Math.max(1, L.chips.filter((c) => c.y === L.chips[0].y).length);
  let cur = 0;
  let kbd = false;
  let shown = logic.serial;

  const nextFree = (from: number, step: number): number => {
    const free = logic.remaining;
    if (free.length === 0) return from;
    if (step === 0) return free.find((i) => i >= from) ?? free[free.length - 1];
    const at = Math.max(0, free.findIndex((i) => i >= from));
    return free[Math.min(free.length - 1, Math.max(0, at + step))];
  };

  const draw = () => {
    const count = logic.pool.length;
    const fb = logic.feedback;
    const placed = logic.shown;
    const ok = (k: number) => logic.slots[k] !== undefined && logic.pool[logic.slots[k]] === logic.item.tokens[k];
    const shake = fb && !fb.correct && !ctx.reducedMotion && fb.msLeft > t.wrongRevealMs - t.shakeMs
      ? Math.round(Math.sin((fb.msLeft / t.shakePeriodMs) * TWO_PI) * t.shakePx) : 0;
    panels.forEach((p, k) => {
      p.group.visible = k < count;
      if (k >= count) return;
      const filled = k < placed.length;
      const good = fb ? ok(k) : false;
      p.frame.visible = p.art.visible = p.caption.visible = filled || fb !== null;
      p.art.visible = p.frame.visible && L.artFits;
      p.empty.visible = !p.frame.visible;
      p.text.visible = filled;
      if (filled) setFitted(p.text, placed[k], pw - 2 * (t.captionInset + t.textPad));
      p.frame.texture = fb ? (good ? tex.good : tex.bad) : tex.idle;
      p.mark.visible = fb !== null;
      p.mark.texture = good ? tex.ok : tex.bad_;
      p.group.x = L.panels[k].x + (fb && !good ? shake : 0);
    });
    chips.forEach((c, i) => {
      const on = i < count && !logic.isUsed(i);
      c.sp.visible = c.label.visible = on;
      if (on) setFitted(c.label, logic.pool[i], cw - 2 * t.textPad);
    });
    if (!logic.remaining.includes(cur)) cur = nextFree(cur, 0);
    cursor.visible = kbd && logic.phase === "arranging" && logic.remaining.length > 0;
    if (cursor.visible) cursor.position.set(L.chips[cur].x - 3, L.chips[cur].y - 3);
    dyn.clear();
    const asking = logic.phase === "arranging";
    drawBar(pen, 0, L.barY, ctx.width, t.patienceBarH, asking ? logic.timeFraction : 0, logic.timeFraction <= t.lowPatience ? C.red : C.white);
    hud.update(logic.hearts, logic.score.score, ctx.timer.fraction, logic.score.combo);
  };

  return {
    view: scene.view,
    start() { /* chips can be placed once the countdown ends */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      if (shown !== logic.serial) { shown = logic.serial; cur = 0; }
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") { kbd = true; logic.place(a.index); }
      else if (a.type === "back") logic.undo();
      else if (a.type === "move") { kbd = true; cur = nextFree(cur, a.dx + a.dy * poolCols); }
      else if (a.type === "confirm") { kbd = true; logic.place(cur); }
      else if (a.type === "point") {
        kbd = false;
        const c = L.chips.findIndex((r, i) => !logic.isUsed(i) && i < logic.pool.length && pointInRect(a, r));
        if (c >= 0) { logic.place(c); return; }
        const k = L.panels.findIndex((r) => pointInRect(a, r));
        if (k >= 0) logic.remove(k);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "panel-shuffle", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); scene.destroy(); },
  };
}
