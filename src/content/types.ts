import type { z } from "zod";
import type {
  AchievementSchema,
  ConceptSchema,
  ContentIndexSchema,
  CurriculumSchema,
  DialogueLineSchema,
  DialogueQuestionSchema,
  DialogueSchema,
  FeatureSchema,
  GeneratorSchema,
  GrammarPointSchema,
  LanguageSchema,
  LearnCardSchema,
  LessonSchema,
  LexemeSchema,
  LocalizedSchema,
  ScalarSchema,
  SelectorSchema,
  TranslatorSchema,
  UnitSchema,
} from "./schemas";

export type Scalar = z.infer<typeof ScalarSchema>;
export type Localized = z.infer<typeof LocalizedSchema>;
export type Concept = z.infer<typeof ConceptSchema>;
export type Feature = z.infer<typeof FeatureSchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type Lexeme = z.infer<typeof LexemeSchema>;
export type Generator = z.infer<typeof GeneratorSchema>;
export type GrammarPoint = z.infer<typeof GrammarPointSchema>;
export type Selector = z.infer<typeof SelectorSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type LearnCard = z.infer<typeof LearnCardSchema>;
export type Unit = z.infer<typeof UnitSchema>;
export type Curriculum = z.infer<typeof CurriculumSchema>;
export type Dialogue = z.infer<typeof DialogueSchema>;
export type DialogueLine = z.infer<typeof DialogueLineSchema>;
export type DialogueQuestion = z.infer<typeof DialogueQuestionSchema>;
export type Achievement = z.infer<typeof AchievementSchema>;
export type Translator = z.infer<typeof TranslatorSchema>;
export type ContentIndex = z.infer<typeof ContentIndexSchema>;

/** Everything the app needs for one language course. */
export interface LanguageBundle {
  language: Language;
  lexicon: Lexeme[];
  grammar: GrammarPoint[];
  curriculum: Curriculum;
  dialogues: Dialogue[];
}
