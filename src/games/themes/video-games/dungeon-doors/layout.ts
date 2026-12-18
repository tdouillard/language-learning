import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.dungeon-doors`. */
export interface DoorsTuning {
  hearts: number; torchMs: number; correctFeedbackMs: number; wrongRevealMs: number;
  hudHeight: number; timerBarWidth: number; promptHeight: number; promptMaxWidth: number;
  doorMaxWidth: number; doorHeight: number; doorGapMin: number; doorsFromBottom: number;
  plaqueHeight: number; plaqueGap: number; sparksCorrect: number; sparksWrong: number;
  signMarginY: number; torchGapY: number; torchBarH: number; markScale: number; markInset: number;
}

export interface DoorsLayout {
  width: number; height: number; hud: number;
  sign: Rect; torch: Rect; doors: Rect[]; plaques: Rect[];
}

/** A sign with the prompt, a torch bar under it, and one door per option along the bottom, each with a plaque above. */
export function doorsLayout(width: number, height: number, t: DoorsTuning, options: number): DoorsLayout {
  const sw = Math.min(t.promptMaxWidth, width - 16);
  const sign: Rect = { x: Math.floor((width - sw) / 2), y: t.hudHeight + t.signMarginY, w: sw, h: t.promptHeight };
  const torch: Rect = { x: sign.x, y: sign.y + sign.h + t.torchGapY, w: sign.w, h: t.torchBarH };
  const n = Math.max(1, options);
  const dw = Math.min(t.doorMaxWidth, Math.floor((width - 2 * t.doorGapMin - (n - 1) * t.doorGapMin) / n));
  const rowW = n * dw + (n - 1) * t.doorGapMin;
  const x0 = Math.floor((width - rowW) / 2);
  const dh = Math.min(t.doorHeight, height - t.doorsFromBottom - (torch.y + torch.h + t.plaqueGap + t.plaqueHeight + t.plaqueGap));
  const doorY = height - t.doorsFromBottom - dh;
  const doors = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (dw + t.doorGapMin), y: doorY, w: dw, h: dh }));
  const plaques = doors.map((d) => ({ x: d.x, y: d.y - t.plaqueGap - t.plaqueHeight, w: d.w, h: t.plaqueHeight }));
  return { width, height, hud: t.hudHeight, sign, torch, doors, plaques };
}
