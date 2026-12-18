import crypto from "node:crypto";

/* Pure planning for `content:audio`: which clips are missing or stale. No file or process access. */

export interface AudioLexeme {
  concept: string;
  lemma: string;
  audio?: string;
}

/** concept id -> fingerprint of what was synthesised (voice + text). */
export type Manifest = Record<string, string>;

export interface AudioJob {
  concept: string;
  text: string;
  fingerprint: string;
  reason: "missing" | "changed";
}

export interface AudioPlan {
  jobs: AudioJob[];
  upToDate: number;
}

export function fingerprint(voice: string, text: string): string {
  return crypto.createHash("sha256").update(`${voice}\n${text}`).digest("hex").slice(0, 16);
}

/**
 * Only lexemes with `audio: auto` are generated (explicit file names are hand-supplied).
 * A clip is skipped when the file exists and its manifest fingerprint matches.
 */
export function planAudio(
  lexemes: AudioLexeme[],
  voice: string,
  manifest: Manifest,
  fileExists: (concept: string) => boolean,
): AudioPlan {
  const jobs: AudioJob[] = [];
  let upToDate = 0;
  const seen = new Set<string>();
  for (const lx of lexemes) {
    if (lx.audio !== "auto" || seen.has(lx.concept)) continue;
    seen.add(lx.concept);
    const fp = fingerprint(voice, lx.lemma);
    if (!fileExists(lx.concept)) jobs.push({ concept: lx.concept, text: lx.lemma, fingerprint: fp, reason: "missing" });
    else if (manifest[lx.concept] !== fp) jobs.push({ concept: lx.concept, text: lx.lemma, fingerprint: fp, reason: "changed" });
    else upToDate++;
  }
  return { jobs, upToDate };
}
