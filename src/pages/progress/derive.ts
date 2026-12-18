/* Pure derivations behind the Progress page: no React, no fetching, so they test against plain objects. */
import type { AchievementDef, ConditionType, LangStats, Stats } from "../../learning/achievements";
import { statValue } from "../../learning/achievements";
import { learningConfig } from "../../learning/config";
import type { CardState, LearningConfig } from "../../learning/types";
import type { Achievement, Concept, LanguageBundle, Lexeme, Localized } from "../../content/types";
import type { AchievementRow, GameResultRow, SessionRow, TestResultRow } from "../../services/schemas";
import type { GameMeta } from "../../games/types";
import type { LessonStatus, PathStep } from "../../session/plan";

const MS_PER_DAY = 86_400_000;
const MS_PER_MIN = 60_000;
const PERFECT_ACCURACY = 1;
const KNOWN_TYPES: readonly ConditionType[] = ["words_learned", "sessions", "streak_days", "games_played", "perfect_game"];

/** A word is "learned" once its memory is stable enough (same threshold as lesson mastery). */
export function isLearned(state: Pick<CardState, "stability"> | undefined, cfg: LearningConfig = learningConfig): boolean {
  return (state?.stability ?? 0) >= cfg.mastery.stabilityDays;
}

export const countLearned = (states: readonly (Pick<CardState, "stability">)[], cfg: LearningConfig = learningConfig): number =>
  states.filter((s) => isLearned(s, cfg)).length;

const dayIndex = (d: Date): number => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY);

/** Consecutive days with a session, ending today (or yesterday: the day is not over yet). */
export function streakDays(sessions: readonly Pick<SessionRow, "started_at">[], today: Date): number {
  const days = new Set(sessions.map((s) => dayIndex(new Date(s.started_at))));
  let day = dayIndex(today);
  if (!days.has(day)) day -= 1;
  let n = 0;
  while (days.has(day)) { n += 1; day -= 1; }
  return n;
}

export const totalMinutes = (sessions: readonly SessionRow[]): number =>
  Math.round(
    sessions.reduce((sum, s) => sum + (s.ended_at ? Math.max(0, Date.parse(s.ended_at) - Date.parse(s.started_at)) : 0), 0) / MS_PER_MIN,
  );

export interface LangInput {
  lang: string;
  courseId: string;
  states: readonly CardState[];
  sessions: readonly SessionRow[];
}

/** Per-language stats for the achievement conditions. Game results belong to a language through their session. */
export function buildStats(inputs: readonly LangInput[], results: readonly GameResultRow[], today: Date): Stats {
  const perLang: Record<string, LangStats> = {};
  for (const inp of inputs) {
    const prev = perLang[inp.lang];
    const ids = new Set(inp.sessions.map((s) => s.id));
    const mine = results.filter((r) => ids.has(r.session_id));
    const next: LangStats = {
      wordsLearned: countLearned(inp.states),
      sessions: inp.sessions.length,
      streakDays: streakDays(inp.sessions, today),
      gamesPlayed: mine.length,
      perfectGames: mine.filter((r) => r.accuracy >= PERFECT_ACCURACY).length,
    };
    // Two courses with the same target language count together (streak: the best one).
    perLang[inp.lang] = prev
      ? { ...next, wordsLearned: Math.max(prev.wordsLearned, next.wordsLearned), sessions: prev.sessions + next.sessions,
          gamesPlayed: prev.gamesPlayed + next.gamesPlayed, perfectGames: prev.perfectGames + next.perfectGames,
          streakDays: Math.max(prev.streakDays, next.streakDays) }
      : next;
  }
  return { perLang };
}

/* ---------- achievements ---------- */

export interface AchievementView {
  id: string;
  icon: string;
  unlocked: boolean;
  unlockedAt: string | null;
  /** Current value and target of the condition, for a "12 / 50" hint. */
  value: number;
  target: number;
  def: Achievement;
}

/** Content definitions the evaluator understands (unknown condition types are ignored, never crash). */
export function toDefs(list: readonly Achievement[]): AchievementDef[] {
  return list
    .filter((a) => (KNOWN_TYPES as readonly string[]).includes(a.condition.type))
    .map((a) => ({ id: a.id, condition: { type: a.condition.type as ConditionType, count: a.condition.count ?? 0, lang: a.condition.lang } }));
}

export function achievementViews(list: readonly Achievement[], rows: readonly AchievementRow[], stats: Stats): AchievementView[] {
  const at = new Map<string, string>();
  for (const r of rows) {
    const prev = at.get(r.achievement_id);
    if (!prev || r.unlocked_at < prev) at.set(r.achievement_id, r.unlocked_at);
  }
  const defs = new Map(toDefs(list).map((d) => [d.id, d]));
  return list.map((def) => {
    const d = defs.get(def.id);
    const target = def.condition.count ?? 0;
    const value = d ? Math.min(statValue(stats, d.condition), target) : 0;
    const unlockedAt = at.get(def.id) ?? null;
    return { id: def.id, icon: def.icon, unlocked: unlockedAt !== null, unlockedAt, value, target, def };
  });
}

/* ---------- games ---------- */

export interface GameStat {
  meta: GameMeta;
  plays: number;
  bestScore: number;
  /** 0..1 mean accuracy over all plays. */
  accuracy: number;
}

export function gameStats(games: readonly GameMeta[], results: readonly GameResultRow[], sessionIds: ReadonlySet<string>): GameStat[] {
  return games.map((meta) => {
    const mine = results.filter((r) => r.game_id === meta.id && sessionIds.has(r.session_id));
    const plays = mine.length;
    return {
      meta, plays,
      bestScore: mine.reduce((m, r) => Math.max(m, r.score), 0),
      accuracy: plays ? mine.reduce((s, r) => s + r.accuracy, 0) / plays : 0,
    };
  });
}

/* ---------- vocabulary ---------- */

export type VocabStatus = "learned" | "learning" | "new" | "locked";

export interface VocabRow {
  conceptId: string;
  lemma: string;
  /** Definite article (or other "article" feature value) to show next to the lemma, if the language has one. */
  article: string | null;
  cefr: string | null;
  tags: string[];
  status: VocabStatus;
  hasAudio: boolean;
}

/** The article to display for a lexeme, from the language's `display: article` features and its article table. */
export function articleOf(lexeme: Lexeme, lang: LanguageBundle["language"]): string | null {
  for (const [name, feature] of Object.entries(lang.features)) {
    if (feature.display !== "article") continue;
    const value = lexeme.features[name];
    if (value === undefined) continue;
    const cell = lang.articles.definite?.[String(value)];
    if (typeof cell === "string") return cell;
    if (cell) return cell.nom ?? Object.values(cell).find((v): v is string => typeof v === "string") ?? null;
  }
  return null;
}

export function vocabulary(
  target: LanguageBundle, concepts: readonly Concept[], states: readonly (CardState & { item_id: string })[], path: readonly PathStep[],
): VocabRow[] {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const state = new Map(states.map((s) => [s.item_id, s]));
  const lockedConcepts = new Set<string>();
  const openConcepts = new Set<string>();
  for (const step of path) {
    for (const id of step.info.conceptIds) (step.status === "locked" ? lockedConcepts : openConcepts).add(id);
  }
  return target.lexicon.map((lx) => {
    const st = state.get(lx.concept);
    const concept = byId.get(lx.concept);
    const status: VocabStatus = isLearned(st) ? "learned"
      : st && st.reps > 0 ? "learning"
      : lockedConcepts.has(lx.concept) && !openConcepts.has(lx.concept) ? "locked"
      : "new";
    return {
      conceptId: lx.concept, lemma: lx.lemma, article: articleOf(lx, target.language),
      cefr: concept?.cefr ?? null, tags: concept?.tags ?? [], status, hasAudio: lx.audio !== undefined,
    };
  });
}

export interface VocabFilter { status: VocabStatus | "all"; cefr: string | "all"; tag: string | "all" }
export const ALL_FILTER: VocabFilter = { status: "all", cefr: "all", tag: "all" };

export const filterVocab = (rows: readonly VocabRow[], f: VocabFilter): VocabRow[] =>
  rows.filter((r) => (f.status === "all" || r.status === f.status) && (f.cefr === "all" || r.cefr === f.cefr) && (f.tag === "all" || r.tags.includes(f.tag)));

/* ---------- lessons / overview ---------- */

export interface LessonView { id: string; unitId: string; title: Localized | undefined; status: LessonStatus; mastery: number }

export const lessonViews = (path: readonly PathStep[]): LessonView[] =>
  path.map((p) => ({ id: p.info.id, unitId: p.info.unitId, title: p.info.lesson.title, status: p.status, mastery: p.mastery }));

/** CEFR level of the most recent test, or null when none was taken. */
export function latestCefr(results: readonly TestResultRow[]): string | null {
  const last = [...results].sort((a, b) => b.taken_at.localeCompare(a.taken_at))[0];
  return last ? last.cefr : null;
}

export interface Overview { wordsLearned: number; sessions: number; minutes: number; streak: number; cefr: string | null }

export function overview(states: readonly CardState[], sessions: readonly SessionRow[], tests: readonly TestResultRow[], today: Date): Overview {
  return { wordsLearned: countLearned(states), sessions: sessions.length, minutes: totalMinutes(sessions), streak: streakDays(sessions, today), cefr: latestCefr(tests) };
}

