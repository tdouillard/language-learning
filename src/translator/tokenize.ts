export interface Token {
  text: string;
  /** True for words the user can tap; false for spaces and punctuation. */
  word: boolean;
}

const WORD = /[\p{L}\p{M}][\p{L}\p{M}\p{N}'’-]*/gu;

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD)) {
    const start = m.index ?? 0;
    const word = m[0].replace(/['’-]+$/u, "");
    if (start > last) out.push({ text: text.slice(last, start), word: false });
    out.push({ text: word, word: true });
    last = start + word.length;
  }
  if (last < text.length) out.push({ text: text.slice(last), word: false });
  return out;
}
