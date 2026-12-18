import { drawGrid } from "../../../engine/pixelart";
import type { PixelBuffer } from "../../../engine/pixelart";

export const FOOD_SIZE = 16;

/** Legend for the hand-authored 16x16 dish grids (o = outline, 3-4 tone ramps lit from the top-left). */
export const FOOD_LEGEND: Readonly<Record<string, string>> = {
  o: "#2a120c", r: "#c8312a", R: "#8e1f22", h: "#ff9a88", g: "#58a83c", G: "#2f6b2c", L: "#8be070", b: "#6b3a1a",
  t: "#c8803a", T: "#8f5622", y: "#f4c660", Y: "#f4c430", d: "#c8921a", l: "#ffe27a", n: "#a8741a",
  w: "#f4f8ff", W: "#b8c8e0", z: "#ffffff", c: "#fffbee", B: "#3a7bd5", C: "#7ec0ee", D: "#1f4c96",
  k: "#ffc233", K: "#e89a10", f: "#6a9bd0", F: "#3f6aa0", s: "#b8d0e8", S: "#e8f0fa",
  p: "#f2ecd8", P: "#c4b898", u: "#7e68d0", U: "#3a2c70", v: "#a898ec",
  a: "#e8782a", A: "#b8501a", m: "#f7a8b8", M: "#d97a92", q: "#d03a4c", Q: "#7a1424", j: "#f06a76", H: "#cfeaff",
};

const BLANK = "................";

/** Keyed by the last segment of the concept `image` key (food/apple -> apple). */
export const FOOD_GRIDS: Readonly<Record<string, readonly string[]>> = {
  apple: [".......bb.......", "......bb..gg....", ".....b..ggGg....", "....ooooooGoo...", "..oorrrrrrrrroo.", ".orrhhrrrrrrrRRo", ".orhhrrrrrrrrRRo", "orrhrrrrrrrrrrRo", "orrrrrrrrrrrrrRo", "orrrrrrrrrrrrRRo", "orrrrrrrrrrrrRRo", ".orrrrrrrrrrRRo.", ".orrrrrrrrrRRRo.", "..oorrrrrRRRRoo.", "...ooorrRRRoo...", ".....oooooo....."],
  bread: [BLANK, BLANK, "....oooooooo....", "..ooyyytyytyyoo.", ".oyyttyyyttyyyto", "oyytTTyytTTyyytT", "oytTTyyyTTyyytTo", "oytTyyyyyTTyytTo", "otTTyyyyyyTTytTo", "otTTTyyyyyyTTTTo", "ootTTTTTTTTTTToo", ".ooTTTTTTTTTToo.", "..ooooooooooooo.", BLANK, BLANK, BLANK],
  cheese: [BLANK, BLANK, "..........ooooo.", "......oooooollYo", "...oooollllYYYdo", ".oollllYYYYnnYdo", "olllYYYYYnnYYYdo", "oYllYYYYYnnYYYdo", "oYYYYnnYYYYYYddo", "oYYYnnYYYYYYYddo", "oYYYYYYYYYnnYdo.", "oYYYYYYYYnnYddo.", "oYYYYYYYYYYddoo.", "ooddddddddddoo..", ".ooooooooooo....", BLANK],
  milk: [BLANK, ".....oooooo.....", ".....oBBBBo.....", ".....oBBBBo.....", "....owwwwwwo....", "...owwwwwwwwo...", "..ozzwwwwwwWWo..", "..ozwwwwwwwWWo..", "..ozwwBBBBwWWo..", "..owwwBzzBwWWo..", "..owwwBBBBwWWo..", "..owwwwwwwwWWo..", "..owwwwwwwWWWo..", "..oWWWWWWWWWWo..", "...oooooooooo...", BLANK],
  water: [BLANK, "...oooooooooo...", "..oHHHHHHHHHHo..", "..oHzHHHHHHHHo..", "..oHzHHHHHHHHo..", "..ozCCCCCCCCzo..", "..oCzCCCCCCCBo..", "..oCzCCCCCCBBo..", "..oCCCCCCCCBBo..", "..oCCCCCCCBBBo..", "...oCCCCCCBBo...", "...oCCCCCBBDo...", "...oBBBBBDDDo...", "....oooooooo....", BLANK, BLANK],
  egg: [BLANK, BLANK, BLANK, "....ooooooo.....", "..ooozzzzzzoo...", ".ozzzzzzzzzzzoo.", "ozzzzzkkkkzzzzzo", "ozzzzkkllkkzzzWo", "ozzzzkkkkkKzzzWo", "ozzzzzkkKKzzzWWo", "oWzzzzzzzzzzzWWo", ".oWzzzzzzzzzWWo.", "..ooWWzzzzWWoo..", "....oooooooo....", BLANK, BLANK],
  fish: [BLANK, BLANK, BLANK, BLANK, "......oooo......", "....ooFFFFoo..oo", "..ooffffffffooFo", ".ofzosssssfooFFo", "oSffsSsssfffoFFo", "oSffssssssffoFFo", ".ooffssssfffoFo.", "...ooooooooo..oo", BLANK, BLANK, BLANK, BLANK],
  rice: [BLANK, BLANK, BLANK, "......oooo......", "....ooppppoo....", "...oppzppppPo...", "..oppzpzpppppPo.", ".oppzpppzpppppPo", "oooooooooooooooo", "ovvvvvvvvvvvvvuo", "ouvvvuuuuuuuuuUo", ".ouuruuruuruuUo.", "..ouuuuuuuUUUo..", "...ooUUUUUUoo...", "....oooooooo....", BLANK],
  soup: [BLANK, "......W.....W...", ".....W.....W....", "......W...W.....", "....oooooooo....", "..ooaaaaaaaaoo..", ".oaaLaaaaaaAaao.", "oaaaaakkaaaaAAao", "oooooooooooooooo", "ojjjjjjjjjjjjjqo", "ojjjjqqqqqqqqqQo", ".oqqrqqrqqrqqQo.", "..oqqqqqqqQQQo..", "...ooQQQQQQoo...", "....oooooooo....", BLANK],
  cake: [BLANK, ".......b........", "......orro......", "......orRo......", ".....oommmmoo...", "..oommmmmmmmmoo.", ".ommmMmmmMmmmMmo", ".ooyyyyyyyyyyoo.", "oyyyyyyyyyyyyyTo", "occcccccccccccco", "oyyyyyyyyyyyyyTo", "otyyyyyyyyyyyTTo", "ottttttttttttTTo", "oWWWWWWWWWWWWWWo", ".oooooooooooooo.", BLANK],
  butter: [BLANK, BLANK, BLANK, "....oooooooooo..", "...olllllllllloo", "..ollllllllllloo", ".ooooooooooooooo", ".oSSzYYYYYYYYYdo", ".oSSzYlYYYYYYYdo", ".oSSzYlYYYYYYYdo", ".oSSYYYYYYYYYddo", ".oddddddddddddo.", ".oooooooooooooo.", "..oWWWWWWWWWWo..", "...oooooooooo...", BLANK],
  salad: [BLANK, BLANK, "..ooo..oooo.....", ".oLLLoooLLLoo...", "oLLgLLLLLgLLLroo", "oLgGGLLrrLLGGLro", "oggGgLLrhrLgGgGo", "ooGGggGrrrGgGGoo", "oooooooooooooooo", "ovvvvvvvvvvvvvuo", "ouvvvuuuuuuuuuUo", ".ouuuuuuuuuuuUo.", "..ouuuuuuuUUUo..", "...ooUUUUUUoo...", "....oooooooo....", BLANK],
};

export const FOOD_KEYS: readonly string[] = Object.keys(FOOD_GRIDS);

/** Last path segment of a concept image key (`food/apple` -> `apple`). */
export const foodKey = (image?: string): string => (image ?? "").split("/").pop() ?? "";

/** The 16x16 sprite for a concept image key, or null (callers then fall back to a text label). */
export function buildFood(imageOrKey?: string): PixelBuffer | null {
  const rows = FOOD_GRIDS[foodKey(imageOrKey)];
  return rows ? drawGrid(rows, FOOD_LEGEND, FOOD_SIZE, FOOD_SIZE) : null;
}
