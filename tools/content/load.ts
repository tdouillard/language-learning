import fs from "node:fs";
import type { z } from "zod";
import path from "node:path";
import {
  AchievementsFileSchema,
  ConceptFileSchema,
  CurriculumSchema,
  DialogueFileSchema,
  GrammarFileSchema,
  LanguageSchema,
  LexiconFileSchema,
  TranslatorSchema,
} from "../../src/content/schemas";
import type { Achievement, Concept, Curriculum, Dialogue, GrammarPoint, Language, Lexeme, Translator } from "../../src/content/types";
import { listDirs, listFiles, parseWith, readYaml, type Issue, type YamlFile } from "./io";

/** A parsed record together with where it came from (for error messages). */
export interface Sourced<T> {
  value: T;
  src: YamlFile;
  index: number;
}

export interface LoadedLanguage {
  dir: string;
  language: Language | null;
  languageSrc: YamlFile | null;
  lexicon: Sourced<Lexeme>[];
  grammar: Sourced<GrammarPoint>[];
  /** content/languages/<code>/dialogues/*.yaml; a missing folder means none. */
  dialogues: Sourced<Dialogue>[];
  curriculum: Curriculum | null;
  curriculumSrc: YamlFile | null;
}

export interface LoadedContent {
  contentDir: string;
  displayRoot: string;
  concepts: Sourced<Concept>[];
  achievements: Sourced<Achievement>[];
  translator: Translator | null;
  translatorSrc: YamlFile | null;
  languages: Record<string, LoadedLanguage>;
  issues: Issue[];
}

function loadList<T>(files: string[], schema: z.ZodType<T[]>, root: string, issues: Issue[]): Sourced<T>[] {
  const out: Sourced<T>[] = [];
  for (const abs of files) {
    const src = readYaml(abs, root, issues);
    if (!src) continue;
    const list = parseWith(src, schema, issues, []);
    list?.forEach((value, index) => out.push({ value, src, index }));
  }
  return out;
}

/** Read and schema-check everything under `contentDir`; cross-reference rules live in validate.ts. */
export function loadContent(contentDir: string, displayRoot = path.dirname(contentDir)): LoadedContent {
  const issues: Issue[] = [];
  const yamlFiles = (dir: string) => listFiles(dir, /\.ya?ml$/);
  const one = (abs: string) => (fs.existsSync(abs) ? readYaml(abs, displayRoot, issues) : null);

  const concepts = loadList<Concept>(yamlFiles(path.join(contentDir, "concepts")), ConceptFileSchema, displayRoot, issues);
  const achievements = loadList<Achievement>(
    [path.join(contentDir, "achievements.yaml")].filter((f) => fs.existsSync(f)),
    AchievementsFileSchema,
    displayRoot,
    issues,
  );
  const translatorSrc = one(path.join(contentDir, "translator.yaml"));
  const translator = translatorSrc ? parseWith(translatorSrc, TranslatorSchema, issues) : null;

  const languages: Record<string, LoadedLanguage> = {};
  const langRoot = path.join(contentDir, "languages");
  for (const code of listDirs(langRoot)) {
    const dir = path.join(langRoot, code);
    const languageSrc = one(path.join(dir, "language.yaml"));
    if (!languageSrc) issues.push({ level: "error", file: path.relative(displayRoot, dir).split(path.sep).join("/"), message: "missing language.yaml" });
    const curriculumSrc = one(path.join(dir, "curriculum.yaml"));
    languages[code] = {
      dir,
      languageSrc,
      language: languageSrc ? parseWith(languageSrc, LanguageSchema, issues) : null,
      lexicon: loadList<Lexeme>(yamlFiles(path.join(dir, "lexicon")), LexiconFileSchema, displayRoot, issues),
      grammar: loadList<GrammarPoint>(yamlFiles(path.join(dir, "grammar")), GrammarFileSchema, displayRoot, issues),
      dialogues: loadList<Dialogue>(yamlFiles(path.join(dir, "dialogues")), DialogueFileSchema, displayRoot, issues),
      curriculumSrc,
      curriculum: curriculumSrc ? parseWith(curriculumSrc, CurriculumSchema, issues, { units: [] }) : null,
    };
  }
  return { contentDir, displayRoot, concepts, achievements, translator, translatorSrc, languages, issues };
}
