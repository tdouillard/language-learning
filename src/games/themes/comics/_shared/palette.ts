import { THEMES } from "../../../config";

const P = THEMES.comics.palette;

/** Named picks from the comics palette in config/games.json (themes.comics). */
export const C = {
  ink: P[0], white: P[1], red: P[2], blue: P[3], yellow: P[4], pink: P[5], sky: P[6], green: P[7],
  orange: P[8], purple: P[9], cream: P[10], grey: P[11], dred: P[12], dblue: P[13], dyellow: P[14], lgrey: P[15],
} as const;

/** Shading ramps, dark -> light, built from the palette plus a few in-between inks. */
export const RAMP = {
  red: [C.dred, C.red, "#ff5a4a", C.pink],
  blue: [C.dblue, C.blue, "#5b8cff", C.sky],
  yellow: [C.dyellow, "#e6b800", C.yellow, "#fff28a"],
  green: ["#16501f", "#1f6d2c", C.green, "#7ddc8c"],
  purple: ["#4a2a6e", "#6a3a96", C.purple, "#c79be6"],
  orange: ["#a0500c", C.orange, "#ffb050", "#ffd890"],
  backdrop: ["#1c3fb0", "#2f5fe0", C.blue, "#5b8cff"],
  paper: ["#cfc2a0", C.cream, "#fff8e4", C.white],
  skin: ["#b8704c", "#e09a70", "#f2b58a", "#ffd2b0"],
  steel: ["#5a5a5a", C.grey, C.lgrey, C.white],
  night: ["#0a1030", "#10286e", "#1c3fb0", "#2f5fe0"],
  plum: ["#2a1240", "#3e1d5e", "#552a80", "#7a3fae"],
  wall: ["#7a1018", "#9a1c2a", "#b8283a", "#d83c4c"],
} as const satisfies Record<string, readonly string[]>;

/** Ink-outlined result states shared by every button / card / chip. */
export type Mood = "idle" | "good" | "bad";
export const MOOD_RAMP: Record<Mood, readonly string[]> = {
  idle: RAMP.paper,
  good: RAMP.green,
  bad: RAMP.red,
};

export const MARK_OK = "#8fe39a";
export const MARK_BAD = "#ff8a80";
