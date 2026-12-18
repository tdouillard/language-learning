import { hudHeight } from "../_shared/layout";
import type { Rect } from "../_shared/layout";

/** Values from config/games.json `tuning.vault-cracker`. */
export interface VaultTuning {
  hearts: number; itemMs: number; maxAttempts: number; attemptFeedbackMs: number; correctFeedbackMs: number; wrongRevealMs: number;
  lowPatience: number; horizonFrac: number;
  noteWidth: number; noteHeight: number; noteGapY: number; noteTextSize: number; textPad: number;
  patienceGapY: number; patienceBarH: number; vaultGapY: number; vaultMargin: number; vaultPad: number;
  dialMaxW: number; dialH: number; dialGap: number; dialTextSize: number; arrowGap: number; arrowScale: number;
  leverW: number; leverH: number; leverGapY: number; iconScale: number;
  pipSize: number; pipGap: number; markScale: number; markGapY: number;
}

export interface VaultLayout {
  width: number; height: number; hud: number; horizon: number;
  note: Rect; patience: Rect; vault: Rect;
  dials: Rect[];
  lever: Rect;
  pips: Rect[];
}

/** One dial per target letter, centred in a steel vault door; a lever at the bottom submits the combination. */
export function buildLayout(width: number, height: number, t: VaultTuning, dialCount: number): VaultLayout {
  const hud = hudHeight();
  const noteW = Math.min(t.noteWidth, width - 2 * t.vaultMargin);
  const note: Rect = { x: Math.round((width - noteW) / 2), y: hud + t.noteGapY, w: noteW, h: t.noteHeight };
  const patience: Rect = { x: note.x, y: note.y + note.h + t.patienceGapY, w: note.w, h: t.patienceBarH };
  const vaultY = patience.y + patience.h + t.vaultGapY;
  const vault: Rect = { x: t.vaultMargin, y: vaultY, w: width - 2 * t.vaultMargin, h: height - vaultY - t.vaultMargin };
  const dialW = Math.max(1, Math.min(t.dialMaxW, Math.floor((vault.w - 2 * t.vaultPad - (dialCount - 1) * t.dialGap) / dialCount)));
  const rowW = dialCount * dialW + (dialCount - 1) * t.dialGap;
  const rowX = vault.x + Math.floor((vault.w - rowW) / 2);
  const leverY = vault.y + vault.h - t.leverH - t.vaultPad;
  const dialY = vault.y + Math.floor((vault.h - t.dialH - t.leverH - t.leverGapY) / 2);
  const dials = Array.from({ length: dialCount }, (_, i) => ({ x: rowX + i * (dialW + t.dialGap), y: dialY, w: dialW, h: t.dialH }));
  const lever: Rect = { x: vault.x + Math.floor((vault.w - t.leverW) / 2), y: leverY, w: t.leverW, h: t.leverH };
  const pipCount = t.maxAttempts;
  const pipRowW = pipCount * t.pipSize + (pipCount - 1) * t.pipGap;
  const pipX = vault.x + Math.floor((vault.w - pipRowW) / 2);
  const pips = Array.from({ length: pipCount }, (_, i) => ({ x: pipX + i * (t.pipSize + t.pipGap), y: vault.y + t.vaultPad, w: t.pipSize, h: t.pipSize }));
  return { width, height, hud, horizon: Math.round(height * t.horizonFrac), note, patience, vault, dials, lever, pips };
}
