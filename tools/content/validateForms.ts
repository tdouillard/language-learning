import type { Generator, Language } from "../../src/content/types";
import { paradigmOf } from "../../src/content/generators/points";
import cfg from "../../src/content/generators/generators.config.json";

const BLANK = "___";

/** A lexeme's form keys must be declared for its part of speech in language.yaml (`forms`). */
export function formKeyProblems(forms: Record<string, string>, pos: string | undefined, lang: Language): string[] {
  const declared = pos === undefined ? undefined : lang.forms?.[pos];
  return Object.keys(forms).flatMap((k) => {
    if (!declared) return [`form '${k}' is not allowed: no forms are declared for part of speech '${pos ?? "?"}'`];
    return declared.includes(k) ? [] : [`unknown form '${k}' for '${pos}' (declared: ${declared.join(", ")})`];
  });
}

/** Field-level problems of one grammar generator; the runtime only reads the fields listed in schemas.ts. */
export function generatorProblems(gen: Generator, lang: Language): string[] {
  const out: string[] = [];
  const blanks = gen.frame?.split(BLANK).length;
  if (gen.frame !== undefined && blanks !== 2) out.push(`frame needs exactly one '${BLANK}' blank`);
  if (gen.frame !== undefined && gen.form === undefined && gen.paradigm === undefined) out.push("frame needs `form` or `paradigm` + `cell`");
  if (gen.form !== undefined && gen.frame === undefined) out.push("`form` is only read together with `frame`");
  if (gen.form !== undefined) {
    const pos = gen.source?.pos;
    if (!pos) out.push("`form` needs source.pos");
    else if (gen.form !== "lemma" && !(lang.forms?.[pos] ?? []).includes(gen.form)) out.push(`form '${gen.form}' is not declared for '${pos}'`);
  }
  if (gen.paradigm !== undefined) {
    const table = paradigmOf(lang, gen.paradigm);
    if (!table) out.push(`paradigm '${gen.paradigm}' is not declared in language.yaml`);
    else if (gen.cell === undefined) out.push("`paradigm` needs `cell`");
    else if (table[gen.cell] === undefined) out.push(`cell '${gen.cell}' is not in paradigm '${gen.paradigm}'`);
  }
  for (const name of gen.distract ?? []) if (!paradigmOf(lang, name)) out.push(`distract paradigm '${name}' is not declared in language.yaml`);
  if (gen.match !== undefined && !validRegex(gen.match)) out.push(`match is not a valid regular expression: ${gen.match}`);
  if ((gen.sentences || gen.match) && gen.shape !== "sequence") out.push("`sentences` and `match` need shape sequence");
  if (gen.frame !== undefined && gen.shape !== "cloze") out.push("`frame` needs shape cloze");
  for (const s of gen.sentences ?? []) {
    const n = s.split(/\s+/).filter(Boolean).length;
    if (n < cfg.minSequenceTokens || n > cfg.maxSequenceTokens) out.push(`sentence "${s}" has ${n} words (allowed ${cfg.minSequenceTokens}-${cfg.maxSequenceTokens})`);
  }
  return out;
}

/** How many of `texts` the generator's `match` pattern hits; an invalid pattern hits nothing (generatorProblems reports it). */
export function examplesMatching(pattern: string, texts: string[]): number {
  if (!validRegex(pattern)) return 0;
  const re = new RegExp(pattern, "u");
  return texts.filter((t) => re.test(t)).length;
}

function validRegex(source: string): boolean {
  try {
    new RegExp(source, "u");
    return true;
  } catch {
    return false;
  }
}
