/* The one place sprite colours are named. Sprite legends pick from here so tones match across categories. */
export const INK = "#2a1d2e";
export const WHITE = "#ffffff";
export const CREAM = "#fff6e0";
export const CREAM_DARK = "#e8d6b0";
export const GREY_LIGHT = "#d6d6de";
export const GREY = "#9a9aa6";
export const GREY_DARK = "#5e5e6a";
export const BROWN_LIGHT = "#c08050";
export const BROWN = "#8a5a32";
export const BROWN_DARK = "#5a3620";
export const TAN = "#e8c89a";
export const ORANGE = "#f08a2e";
export const ORANGE_DARK = "#b8501a";
export const YELLOW = "#ffd84a";
export const GOLD = "#f2b632";
export const PINK = "#f7a8b8";
export const PINK_DARK = "#d97a92";
export const RED = "#d8443a";
export const RED_LIGHT = "#ff8a7a";
export const BLUE = "#3a7bd5";
export const BLUE_LIGHT = "#8ec5f0";
export const BLUE_DARK = "#1f4c96";
export const SKIN = "#ffd2a8";
export const SKIN_DARK = "#e0a57c";

/* Paint-blob colours for the colour.* sprites: base fill, highlight and shade. */
export const SWATCH = {
  red: { base: "#d8443a", light: "#ff9a8a", dark: "#8e1f22" },
  blue: { base: "#3a7bd5", light: "#8ec5f0", dark: "#1f4c96" },
  green: { base: "#5cb84a", light: "#b6f0a0", dark: "#2f6b2c" },
  yellow: { base: "#ffd84a", light: "#fff4b8", dark: "#d19a1a" },
  black: { base: "#3a3a44", light: "#7a7a88", dark: "#14141a" },
  white: { base: "#f4f8ff", light: "#ffffff", dark: "#b8c8e0" },
  brown: { base: "#a0683a", light: "#d0a070", dark: "#5a3620" },
  grey: { base: "#9a9aa6", light: "#d6d6de", dark: "#5e5e6a" },
  pink: { base: "#f7a8b8", light: "#ffd6df", dark: "#d97a92" },
  orange: { base: "#f08a2e", light: "#ffc27a", dark: "#b8501a" },
} as const;
