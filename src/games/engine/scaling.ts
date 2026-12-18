export interface Resolution { width: number; height: number }

export interface ScaleConfig {
  landscape: Resolution;
  portrait: Resolution;
  maxScale: number;
}

export interface GameLayout {
  portrait: boolean;
  width: number;
  height: number;
  /** Integer when the container fits at least 1x; fractional below that so nothing is cropped. */
  scale: number;
  cssWidth: number;
  cssHeight: number;
}

export function isPortrait(containerW: number, containerH: number): boolean {
  return containerH > containerW;
}

/** Largest integer scale that fits the container (nearest-neighbour friendly). */
export function computeLayout(
  containerW: number, containerH: number, cfg: ScaleConfig, portrait = isPortrait(containerW, containerH),
): GameLayout {
  const { width, height } = portrait ? cfg.portrait : cfg.landscape;
  const fit = Math.min(containerW / width, containerH / height);
  const scale = fit >= 1 ? Math.min(cfg.maxScale, Math.floor(fit)) : Math.max(fit, 0);
  return { portrait, width, height, scale, cssWidth: Math.round(width * scale), cssHeight: Math.round(height * scale) };
}
