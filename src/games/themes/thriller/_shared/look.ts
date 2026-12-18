/** Tuning shared by every thriller scene (HUD, particles, light). Per-game tuning lives in config/games.json. */
export const LOOK = {
  hud: { height: 12, heartX: 4, heartStep: 11, heartY: 2, barX: 44, barH: 4, barY: 4, chipW: 28, chipMargin: 6, scoreW: 24, gap: 10, minBar: 24, maxBar: 104, low: 0.3 },
  rain: { perPanelArea: 0.012, speedPerMs: 0.1, slant: 0.28, len: 3, alpha: 0.55, color: "#6f8fcf" },
  smoke: { everyMs: 150, lifeMs: 1500, risePerMs: 0.018, drift: 0.012, alpha: 0.4, color: "#9aa8c8", jitter: 4, minSize: 2, varSize: 2 },
  spark: { lifeMs: 560, spread: 0.04, lift: 0.024, rand: 0.1, gravityPerMs2: 0.00025, fadeMs: 200, okCount: 18, badCount: 8 },
  cone: { cutoff: 0.32, strongStep: 0.28, alphaSoft: 0x26, alphaStrong: 0x3c },
  vignette: { start: 0.62, alpha: 0x70, dither: 0.35 },
} as const;
