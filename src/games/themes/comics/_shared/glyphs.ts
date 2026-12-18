import type { PixelBuffer } from "../../../engine/pixelart";

/** Tiny hand-authored pixel font, only for onomatopoeia (POW, ZAP...). Not UI text. */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  B: ["##.", "#.#", "##.", "#.#", "##."],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"],
  N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
  O: ["###", "#.#", "#.#", "#.#", "###"],
  P: ["###", "#.#", "###", "#..", "#.."],
  S: ["###", "#..", "###", "..#", "###"],
  W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"],
  Z: ["###", "..#", ".#.", "#..", "###"],
  "!": ["#", "#", "#", ".", "#"],
  "?": ["##.", "..#", ".#.", "...", ".#."],
};

export const GLYPH_H = 5;
const GAP = 1;

const glyphOf = (ch: string): readonly string[] => GLYPHS[ch] ?? GLYPHS["?"];

/** Width in pixels of `text` at `scale`. */
export function glyphWidth(text: string, scale: number): number {
  return [...text].reduce((w, ch, i) => w + glyphOf(ch)[0].length * scale + (i > 0 ? GAP * scale : 0), 0);
}

export function hasGlyphs(text: string): boolean { return [...text].every((ch) => ch in GLYPHS); }

/** Draw `text` with its top-left at (x, y). Returns the drawn width. */
export function drawGlyphs(buf: PixelBuffer, text: string, x: number, y: number, scale: number, color: string): number {
  let cx = x;
  for (const ch of text) {
    const rows = glyphOf(ch);
    rows.forEach((row, j) => [...row].forEach((c, i) => { if (c === "#") buf.rect(cx + i * scale, y + j * scale, scale, scale, color); }));
    cx += (rows[0].length + GAP) * scale;
  }
  return cx - x - GAP * scale;
}
