import type { Rect } from "../../thriller/_shared/layout";

/** Values from config/games.json `tuning.boss-typer`. */
export interface BossTuning {
  hearts: number; bossHp: number; damage: number; wordBaseMs: number; wordPerCharMs: number;
  correctFeedbackMs: number; wrongRevealMs: number; hudHeight: number; timerBarWidth: number;
  promptHeight: number; promptMaxWidth: number; hintFraction: number;
  keyHeightLandscape: number; keyHeightPortrait: number; keyColsLandscape: number; keyColsPortrait: number;
  keyGap: number; keyFlashMs: number; slotMaxWidth: number; slotHeight: number;
  bossIdleBobPx: number; bossBobMs: number; hitShakeMs: number; hitShakePx: number;
  sparksCorrect: number; sparksWrong: number;
  bossScale: number; bossTopGap: number; hpBarH: number; hpGap: number; slotGap: number; keyMargin: number;
  markScale: number; markInset: number;
}

export interface BossLayout {
  width: number; height: number; hud: number;
  sign: Rect; boss: Rect; hp: Rect; slots: Rect[]; keys: Rect[][];
}

/** Word sign on top, the boss in the middle with its HP bar, the typed-word slots, then the on-screen keyboard. */
export function bossLayout(width: number, height: number, t: BossTuning, word: number, keyRows: string[][]): BossLayout {
  const portrait = height > width;
  const sign: Rect = {
    x: Math.floor((width - Math.min(t.promptMaxWidth, width - 16)) / 2), y: t.hudHeight + t.keyMargin,
    w: Math.min(t.promptMaxWidth, width - 16), h: t.promptHeight,
  };
  const bossSize = 12 * t.bossScale;
  const boss: Rect = { x: Math.floor((width - bossSize) / 2), y: sign.y + sign.h + t.bossTopGap, w: bossSize, h: bossSize };
  const hp: Rect = { x: boss.x - t.hpGap, y: boss.y + boss.h + t.hpGap, w: boss.w + 2 * t.hpGap, h: t.hpBarH };
  const slotW = Math.min(t.slotMaxWidth, Math.floor((width - 2 * t.keyMargin - (word - 1) * t.slotGap) / Math.max(1, word)));
  const slotsW = word * slotW + (word - 1) * t.slotGap;
  const slotY = hp.y + hp.h + t.keyMargin;
  const slots = Array.from({ length: word }, (_, i) => ({
    x: Math.floor((width - slotsW) / 2) + i * (slotW + t.slotGap), y: slotY, w: slotW, h: t.slotHeight,
  }));
  const cols = portrait ? t.keyColsPortrait : t.keyColsLandscape;
  const keyH = portrait ? t.keyHeightPortrait : t.keyHeightLandscape;
  const rows = keyRows.length;
  const kbTop = height - t.keyMargin - rows * keyH - (rows - 1) * t.keyGap;
  const keyW = Math.floor((width - 2 * t.keyMargin - (cols - 1) * t.keyGap) / cols);
  const keys = keyRows.map((row, r) => row.map((_, c) => ({
    x: t.keyMargin + c * (keyW + t.keyGap), y: kbTop + r * (keyH + t.keyGap), w: keyW, h: keyH,
  })));
  return { width, height, hud: t.hudHeight, sign, boss, hp, slots, keys };
}
