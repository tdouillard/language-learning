/* Sprite format shared by every category: 16 rows of 16 chars ('.' = transparent) plus a char -> colour legend. */
export const SPRITE_SIZE = 16;

export interface Sprite {
  readonly rows: readonly string[];
  readonly legend: Readonly<Record<string, string>>;
}

export type SpriteSet = Readonly<Record<string, Sprite>>;
