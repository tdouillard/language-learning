import { Container, Graphics, Sprite, Text } from "pixi.js";
import type { Texture } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { bufferToTexture } from "../../../engine/pixeltexture";
import { ListenPickLogic } from "../../../mechanics/listen-pick/logic";
import type { GameContext, GameInstance, ListenChooseItem } from "../../../types";
import { Captions } from "../../_shared/captions";
import { buildChef, buildCustomer, buildFood, buildHeart } from "./art-actors";
import { buildBackdrop, buildBadge, buildBubble, buildCounter, buildDishFrame, buildHudStrip, buildLight, buildPanel } from "./art-world";
import type { DishState } from "./art-world";
import { Fx } from "./fx";
import { drawMark, drawPatience, drawTimeBar, hudLayout } from "./hud";
import { buildLayout } from "./layout";
import type { OrderUpTuning } from "./layout";

const TIME_PANEL = ["#2a1a0e", "#3a2412"];
const CHIP_PANEL = ["#3a2412", "#5a3a20"];
const TEXT = "monospace";
const BADGE_SIZE = 11;
const MOUTH = { x: 16, y: 33, w: 12, h: 2, cornerX: [14, 27], cornerW: 3, up: -2, down: 2 } as const;
const FOOD_SIZE = 16;
const MARK_SCALE = 2;
const MARK_OFFSET = { x: 8, y: 6 } as const;
const BUBBLE_TEXT_Y = 11;
const PATIENCE_PAD = 4;

const isListen = (i: { shape: string }): i is ListenChooseItem => i.shape === "listen-choose";
const text = (size: number, fill: string) => new Text({ text: "", style: { fontFamily: TEXT, fontWeight: "bold", fontSize: size, fill } });

export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as OrderUpTuning;
  const items = ctx.items.filter(isListen);
  const optionCount = Math.max(...items.map((i) => i.options.length));
  const L = buildLayout(ctx.width, ctx.height, t, optionCount);
  const logic = new ListenPickLogic(items, t, ctx.scoring, ctx.rng);
  const fx = new Fx(t, ctx.rng, !ctx.reducedMotion);
  const captions = new Captions();
  const H = hudLayout(ctx.width, t.timerBarWidth);
  const view = new Container();
  const dyn = new Graphics();
  const pen = new Pen(dyn);
  const sprite = (tex: Texture, x = 0, y = 0) => { const s = new Sprite(tex); s.position.set(x, y); return s; };
  const owned: Texture[] = [];
  const tex = (buf: Parameters<typeof bufferToTexture>[0]) => { const x = bufferToTexture(buf); owned.push(x); return x; };

  // ---- pre-rendered layers (built once, then only blitted) ----
  view.addChild(sprite(tex(buildBackdrop(L))));
  const chef = sprite(tex(buildChef()), L.chefX, L.actorY);
  const customer = sprite(tex(buildCustomer()), L.customerX, L.actorY);
  view.addChild(chef, customer, sprite(tex(buildCounter(L))));

  const frames: Record<DishState, Texture> = {
    idle: tex(buildDishFrame(L.dishes[0], "idle")), good: tex(buildDishFrame(L.dishes[0], "good")), bad: tex(buildDishFrame(L.dishes[0], "bad")),
  };
  const badge = tex(buildBadge(BADGE_SIZE));
  const foodCache = new Map<string, Texture | null>();
  const foodFor = (image?: string): Texture | null => {
    const key = (image ?? "").split("/").pop() ?? "";
    if (!foodCache.has(key)) { const b = buildFood(key); foodCache.set(key, b ? tex(b) : null); }
    return foodCache.get(key) ?? null;
  };
  const dishes = L.dishes.map((r, i) => {
    const frame = sprite(frames.idle, r.x - 1, r.y - 1);
    const food = sprite(frames.idle, r.x + (r.w - FOOD_SIZE * t.spriteScale) / 2, r.y + 4);
    food.scale.set(t.spriteScale);
    const label = text(8, "#fff6d8"); label.anchor.set(0.5); label.position.set(r.x + r.w / 2, r.y + r.h / 2 - 4);
    const num = text(8, "#ffd166"); num.text = String(i + 1); num.position.set(r.x + 6, r.y + 5);
    view.addChild(frame, food, label, sprite(badge, r.x + 2, r.y + 2), num);
    return { frame, food, label, num, rect: r };
  });
  view.addChild(dyn);
  view.addChild(sprite(tex(buildLight(L))));
  const bubble = L.bubble;
  view.addChild(sprite(tex(buildBubble(bubble.w, bubble.h)), bubble.x - 1, bubble.y - 1));
  const word = text(12, "#160c10"); word.anchor.set(0.5); word.position.set(bubble.x + bubble.w / 2, bubble.y + BUBBLE_TEXT_Y);
  view.addChild(word);
  view.addChild(sprite(tex(buildHudStrip(L.width, L.hud))));
  const heart = tex(buildHeart());
  const hearts = Array.from({ length: t.hearts }, (_, i) => { const s = sprite(heart, H.heartX + i * H.heartStep, H.heartY); view.addChild(s); return s; });
  view.addChild(sprite(tex(buildPanel(H.barW + 2, 6, TIME_PANEL)), H.barX - 1, H.barY - 3));
  const score = text(8, "#ffd166"); score.position.set(H.scoreX, 2);
  const chip = text(8, "#fff6d8"); chip.text = ctx.lang.toUpperCase(); chip.position.set(H.chipX + 6, 2);
  view.addChild(sprite(tex(buildPanel(H.chipW, 8, CHIP_PANEL)), H.chipX - 1, 1), chip, score);
  const top = new Graphics(); // bars drawn above the pre-rendered panels
  view.addChild(top);
  const topPen = new Pen(top);

  let clock = 0;
  let spoken = 0;
  let showing = -1;
  let started = false;

  const speak = () => { void captions.speak(ctx.audio, { url: logic.item.audio, text: logic.item.text, lang: ctx.lang }); };

  const refresh = () => {
    const item = logic.item;
    word.text = item.text;
    showing = logic.serial;
    dishes.forEach((d, i) => {
      const opt = item.options[i];
      d.frame.visible = d.num.visible = opt !== undefined;
      const ft = foodFor(opt?.image);
      d.food.visible = ft !== null;
      if (ft) d.food.texture = ft;
      d.label.visible = opt !== undefined && ft === null;
      d.label.text = opt?.label ?? "";
    });
  };
  refresh();

  const pick = (i: number) => {
    const ok = logic.choose(i);
    if (ok === null) return;
    captions.outcome(ok, logic.item.options[logic.item.answer]?.label);
    const r = L.dishes[i];
    fx.burst(r.x + r.w / 2, r.y + r.h / 3, ok);
    if (!ok) speak(); // wrong: hear the right word again while the answer is revealed
  };

  const draw = () => {
    const fb = logic.feedback;
    const bob = ctx.reducedMotion ? 0 : Math.trunc(Math.sin(clock / t.actorBobMs) * t.actorBobPx);
    chef.y = L.actorY + bob;
    customer.y = L.actorY + (ctx.reducedMotion ? 0 : Math.trunc(Math.sin(clock / (t.actorBobMs * 1.6))));
    dyn.clear();
    const mood = fb ? (fb.correct ? MOUTH.up : MOUTH.down) : 0;
    const mx = L.customerX;
    const my = customer.y;
    pen.rect("#160c10", mx + MOUTH.x, my + MOUTH.y, MOUTH.w, MOUTH.h);
    MOUTH.cornerX.forEach((cx) => pen.rect("#160c10", mx + cx, my + MOUTH.y + mood, MOUTH.cornerW, 2));
    dishes.forEach((d, i) => {
      const picked = fb?.choice === i;
      const reveal = fb !== null && !fb.correct && i === logic.item.answer;
      d.frame.texture = frames[picked ? (fb.correct ? "good" : "bad") : reveal ? "good" : "idle"];
      const lift = picked && fb.correct ? -3 : ctx.reducedMotion ? 0 : Math.trunc(Math.sin(clock / t.dishBobMs + i) * t.dishBobPx);
      d.food.y = d.rect.y + 4 + lift;
      if (picked || reveal) drawMark(pen, picked ? fb.correct : true, d.rect.x + d.rect.w - MARK_OFFSET.x - 8, d.rect.y + MARK_OFFSET.y, MARK_SCALE);
    });
    const low = logic.patienceFraction <= t.lowPatience;
    top.clear();
    drawPatience(topPen, bubble.x + PATIENCE_PAD, bubble.y + bubble.h - PATIENCE_PAD, bubble.w - 2 * PATIENCE_PAD, logic.phase === "asking" ? logic.patienceFraction : 0, low);
    drawTimeBar(topPen, H, ctx.timer.fraction, ctx.timer.fraction <= t.lowPatience);
    fx.draw(pen);
    hearts.forEach((h, i) => { h.alpha = i < logic.hearts ? 1 : 0.25; });
    score.text = String(logic.score.score).padStart(4, "0");
  };

  return {
    view,
    start() { started = true; },
    update(dtMs, active) {
      clock += dtMs;
      if (active) logic.update(dtMs);
      if (showing !== logic.serial) refresh();
      if (active && started && spoken !== logic.serial) { spoken = logic.serial; speak(); }
      fx.update(dtMs, 82, L.counterTop - 22);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") pick(a.index);
      else if (a.type === "point") { const i = L.dishes.findIndex((r) => pointInRect(a, r)); if (i >= 0) pick(i); }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "order-up", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); captions.destroy(); view.destroy({ children: true }); owned.forEach((x) => x.destroy(true)); },
  };
}
