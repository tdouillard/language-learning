import { z } from "zod";
import {
  AchievementsFileSchema,
  ConceptFileSchema,
  ContentIndexSchema,
  DialogueFileSchema,
  CurriculumSchema,
  GrammarFileSchema,
  LanguageSchema,
  LexiconFileSchema,
  TranslatorSchema,
} from "./schemas";
import type { Achievement, Concept, ContentIndex, LanguageBundle, Translator } from "./types";

/* Browser-side loader for the JSON emitted by tools/content/build.ts (public/content). */

type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface ContentLoader {
  index(): Promise<ContentIndex>;
  concepts(): Promise<Concept[]>;
  achievements(): Promise<Achievement[]>;
  translator(): Promise<Translator | null>;
  language(code: string): Promise<LanguageBundle>;
}

export interface LoaderOptions {
  /** URL prefix of the built content; defaults to `<BASE_URL>content/`. */
  baseUrl?: string;
  fetcher?: Fetcher;
}

function defaultBase(): string {
  const base = typeof import.meta !== "undefined" ? (import.meta.env?.BASE_URL ?? "/") : "/";
  return `${base}content/`;
}

export function createContentLoader(options: LoaderOptions = {}): ContentLoader {
  const baseUrl = options.baseUrl ?? defaultBase();
  const doFetch: Fetcher = options.fetcher ?? ((url) => fetch(url));
  const cache = new Map<string, Promise<unknown>>();

  // The index is always fetched fresh; every other file is addressed with ?v=<hash> for cache busting.
  async function getJson<T>(path: string, schema: z.ZodType<T>, hash?: string): Promise<T> {
    const url = `${baseUrl}${path}${hash ? `?v=${hash}` : ""}`;
    let pending = cache.get(url) as Promise<T> | undefined;
    if (!pending) {
      pending = doFetch(url).then(async (res) => {
        if (!res.ok) throw new Error(`Content request failed (${res.status}): ${url}`);
        return schema.parse(await res.json());
      });
      pending.catch(() => cache.delete(url));
      cache.set(url, pending);
    }
    return pending;
  }

  const index = () => getJson("index.json", ContentIndexSchema);
  return {
    index,
    async concepts() {
      const idx = await index();
      return getJson(idx.concepts, ConceptFileSchema, idx.hash);
    },
    async achievements() {
      const idx = await index();
      return idx.achievements ? getJson(idx.achievements, AchievementsFileSchema, idx.hash) : [];
    },
    async translator() {
      const idx = await index();
      return idx.translator ? getJson(idx.translator, TranslatorSchema, idx.hash) : null;
    },
    async language(code) {
      const idx = await index();
      const entry = idx.languages.find((l) => l.code === code);
      if (!entry) throw new Error(`Unknown content language: ${code}`);
      const f = entry.files;
      const [language, lexicon, grammar, curriculum, dialogues] = await Promise.all([
        getJson(f.language, LanguageSchema, idx.hash),
        getJson(f.lexicon, LexiconFileSchema, idx.hash),
        getJson(f.grammar, GrammarFileSchema, idx.hash),
        getJson(f.curriculum, CurriculumSchema, idx.hash),
        f.dialogues ? getJson(f.dialogues, DialogueFileSchema, idx.hash) : Promise.resolve([]),
      ]);
      return { language, lexicon, grammar, curriculum, dialogues };
    },
  };
}
