import { Container, Graphics } from "pixi.js";
import type { Text, Texture } from "pixi.js";
import type { InputAction } from "../../../engine/input";
import { pointInRect } from "../../../engine/input";
import { Pen } from "../../../engine/pixel";
import { SortBinsLogic } from "../../../mechanics/sort-bins/choose-bin";
import type { CategorizeItem, GameContext, GameInstance } from "../../../types";
import { buildWall } from "../_shared/kitchen-art";
import { buildHeart } from "../_shared/heart";
import { drawMark, drawPatience } from "../_shared/hud";
import { buildDrawer, buildJar, JAR_RAMPS } from "../_shared/props";
import { DARK_TEXT, WOOD } from "../_shared/palette";
import { KitchenHud, makeText, TextureBag } from "../_shared/stage";
import { spiceLayout } from "./layout";
import type { SpiceLayout, SpiceTuning } from "./layout";

const isCategorize = (i: { shape: string }): i is CategorizeItem => i.shape === "categorize";
const STATES = ["idle", "good", "bad"] as const;
type State = (typeof STATES)[number];

/** A jar with a word arrives; drop it in the drawer of its category. */
export function create(ctx: GameContext): GameInstance {
  const t = ctx.config as unknown as SpiceTuning;
  const items = ctx.items.filter(isCategorize);
  const bins = Math.max(...items.map((i) => i.bins.length));
  const L: SpiceLayout = spiceLayout(ctx.width, ctx.height, t, bins);
  const logic = new SortBinsLogic(items, t, ctx.scoring, ctx.rng);
  const bag = new TextureBag();
  const view = new Container();
  view.addChild(bag.sprite(buildWall({ width: ctx.width, height: ctx.height, hud: L.hud, counterTop: L.drawers[0].y }, WOOD)));
  const hud = new KitchenHud(view, ctx, bag, {
    hearts: t.hearts, timerBarWidth: t.timerBarWidth, lowPatience: t.lowPatience, heartTexture: bag.tex(buildHeart()),
  });

  // Jars: one tint per prompt, picked by serial so neighbours differ.
  const jarTex = JAR_RAMPS.map((ramp) => bag.tex(buildJar(L.jar.w, L.jar.h, ramp, t.jarLabelH)));
  const jar = bag.sprite(jarTex[0], L.jar.x - 1, L.jar.y - 1);
  const jarLabel: Text = makeText(t.drawerTextSize, DARK_TEXT);
  jarLabel.anchor.set(0.5, 0);
  jarLabel.position.set(L.jar.x + L.jar.w / 2, L.jar.y + 9);
  view.addChild(jar, jarLabel);

  // Drawers: one accent per category, three visual states (idle, good, bad).
  const drawerTex = JAR_RAMPS.slice(0, Math.max(1, bins)).map((accent, k) => {
    const d = L.drawers[k] ?? L.drawers[0];
    return Object.fromEntries(STATES.map((s) => [s, bag.tex(buildDrawer(d.w, d.h, accent, s))])) as Record<State, Texture>;
  });
  const drawers = L.drawers.map((r, k) => {
    const sp = bag.sprite(drawerTex[k % drawerTex.length].idle, r.x - 1, r.y - 1);
    const label = makeText(t.drawerTextSize, DARK_TEXT);
    label.anchor.set(0.5, 0);
    label.position.set(r.x + r.w / 2, r.y + t.drawerTextY);
    view.addChild(sp, label);
    return { sp, label };
  });
  const dyn = new Graphics();
  view.addChild(dyn);
  const pen = new Pen(dyn);
  let shown = -1;

  const refresh = () => {
    shown = logic.serial;
    const item = logic.item;
    jar.texture = jarTex[logic.serial % jarTex.length];
    jarLabel.text = item.label;
    drawers.forEach((d, k) => {
      d.sp.visible = d.label.visible = k < item.bins.length;
      d.label.text = item.bins[k] ?? "";
      d.sp.texture = drawerTex[k % drawerTex.length].idle;
    });
  };

  const draw = () => {
    if (shown !== logic.serial) refresh();
    const fb = logic.feedback;
    drawers.forEach((d, k) => {
      if (!d.sp.visible) return;
      const state: State = !fb ? "idle" : k === fb.choice && !fb.correct ? "bad" : k === logic.answer ? "good" : "idle";
      d.sp.texture = drawerTex[k % drawerTex.length][state];
    });
    dyn.clear();
    if (fb) {
      if (fb.choice >= 0) drawMark(pen, fb.correct, L.drawers[fb.choice].x + L.drawers[fb.choice].w - t.markBoxW - t.markInset, L.drawers[fb.choice].y + t.markInset, t.markScale);
      if (!fb.correct) { const r = L.drawers[logic.answer]; drawMark(pen, true, r.x + r.w - t.markBoxW - t.markInset, r.y + t.markInset, t.markScale); }
    }
    drawPatience(pen, L.patience.x, L.patience.y, L.patience.w, fb ? 0 : logic.patienceFraction, logic.patienceFraction <= t.lowPatience);
    hud.update(logic.hearts, logic.score.score);
  };

  const choose = (k: number) => { logic.choose(k); };

  return {
    view,
    start() { /* the countdown only animates */ },
    update(dtMs, active) {
      if (active) logic.update(dtMs);
      draw();
    },
    handle(a: InputAction) {
      if (a.type === "select") choose(a.index);
      else if (a.type === "point") {
        const k = L.drawers.findIndex((r) => pointInRect(a, r));
        if (k >= 0) choose(k);
      }
    },
    isOver: () => logic.isOver,
    result: () => ({ gameId: "spice-rack", itemResults: logic.results, score: logic.score.score }),
    destroy() { ctx.audio.stop(); bag.destroy(); view.destroy({ children: true }); },
  };
}
