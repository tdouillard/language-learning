import { createContext, generateLessonItems } from "../content/generators";
import type { GenContext } from "../content/generators";
import { feedsItems } from "../content/generators/points";
import { findDialogue } from "../content/dialogues";
import type { Concept, GrammarPoint, Lesson, LanguageBundle, Localized } from "../content/types";
import { formLabeller } from "./form-labels";
import { GAMES, isImplemented } from "../games/registry";
import type { GameMeta } from "../games/types";
import { learningConfig } from "../learning/config";
import { learnCards } from "../learning/learn";
import { currentLesson, lessonMastery } from "../learning/mastery";
import type { LessonRef } from "../learning/mastery";
import { pickNextGame } from "../learning/recommender";
import type { RecommendInput } from "../learning/recommender";
import { seededRng } from "../learning/rng";
import { buildSessionPlan } from "../learning/scheduler";
import { allowedTiers } from "../learning/tiers";
import type { CardState } from "../learning/types";
import cfg from "./session.config.json";
import type { PlannedGame, SessionPlan, SessionPrefs } from "./types";

export interface PlanInput {
  target: LanguageBundle;
  source: LanguageBundle;
  concepts: readonly Concept[];
  states: Record<string, CardState>;
  recentGameIds?: readonly string[];
  prefs: SessionPrefs;
  now: Date;
  seed: number;
  /** 0 (strong) .. 1 (weak) per skill. */
  weakness?: Record<string, number>;
  games?: readonly GameMeta[];
  /** Which games can be launched; defaults to the implemented ones. */
  isPlayable?: (id: string) => boolean;
  /** UI language for prompts generated from dialogues (en when unset). */
  lang?: string;
}

export interface LessonInfo {
  id: string;
  unitId: string;
  /** The unit's title and "can do" goal, for the Play path. */
  unit: { title: Localized; goal: Localized | undefined };
  lesson: Lesson;
  conceptIds: string[];
  /** Cards whose mastery opens the game tiers (see gateIdsOf). */
  gateIds: string[];
  after: string | null;
}

/** The target language's word ids: the only ids that count as new words in a session summary. */
export const wordIdsOf = (target: LanguageBundle): Set<string> => new Set(target.lexicon.map((l) => l.concept));

/** Concept ids of a lesson: a dialogue's concepts, an explicit list, or a selector over the concept catalogue; only words the target lexicon has. */
export function lessonConceptIds(lesson: Lesson, concepts: readonly Concept[], target: LanguageBundle): string[] {
  const have = new Set(target.lexicon.map((l) => l.concept));
  let ids: string[];
  if (lesson.dialogue !== undefined) ids = findDialogue(target.dialogues, lesson.dialogue)?.concepts ?? [];
  else if (lesson.concepts) ids = lesson.concepts;
  else {
    const s = lesson.selector!;
    ids = concepts
      .filter((c) => (!s.pos || c.pos === s.pos) && (!s.cefr || c.cefr === s.cefr) && (s.tags ?? []).every((t) => c.tags.includes(t)))
      .map((c) => c.id);
    if (s.limit) ids = ids.slice(0, s.limit);
  }
  return ids.filter((id) => have.has(id));
}

/**
 * Card ids whose mastery opens a lesson's game tiers. A dialogue or grammar lesson is gated by its own cards: the
 * dialogue, and the grammar points its games can feed. Its concepts are not used, since earlier lessons usually taught
 * them already. A lesson with no such card (a plain word lesson, or grammar nothing can practise yet) is gated by its concepts.
 */
export function gateIdsOf(lesson: Lesson, conceptIds: readonly string[], target: LanguageBundle): string[] {
  const dialogue = lesson.dialogue !== undefined ? findDialogue(target.dialogues, lesson.dialogue) : undefined;
  const grammar = target.grammar.filter((g) => lesson.grammar.includes(g.id) && g.generators.some(feedsItems)).map((g) => g.id);
  const own = [...(dialogue ? [dialogue.id] : []), ...grammar];
  return own.length ? own : [...conceptIds];
}

export function lessonsOf(target: LanguageBundle, concepts: readonly Concept[]): LessonInfo[] {
  return target.curriculum.units.flatMap((u) =>
    u.lessons.map((lesson) => {
      const conceptIds = lessonConceptIds(lesson, concepts, target);
      return {
        id: lesson.id, unitId: u.id, unit: { title: u.title, goal: u.goal }, lesson, conceptIds,
        gateIds: gateIdsOf(lesson, conceptIds, target), after: lesson.unlock.after,
      };
    }),
  );
}

export type LessonStatus = "done" | "current" | "locked" | "open";
export interface PathStep { info: LessonInfo; status: LessonStatus; mastery: number }

/** Lesson path for the Play page: done / current / locked (an unlocked lesson after the current one shows as open). */
export function lessonPath(lessons: readonly LessonInfo[], states: Record<string, CardState>): PathStep[] {
  const mastery: Record<string, number> = {};
  for (const l of lessons) mastery[l.id] = lessonMastery(l.conceptIds, states);
  const refs: LessonRef[] = lessons.map((l) => ({ id: l.id, after: l.after }));
  const current = currentLesson(refs, mastery);
  return lessons.map((info) => {
    const m = mastery[info.id];
    const locked = info.after !== null && (mastery[info.after] ?? 0) < learningConfig.mastery.unlockThreshold;
    const status: LessonStatus = info.id === current ? "current" : locked ? "locked" : m >= learningConfig.mastery.unlockThreshold ? "done" : "open";
    return { info, status, mastery: m };
  });
}

/**
 * Known words only: planned ids first (drawn first), then the active lesson, then the lessons already passed
 * in curriculum order. Words from later lessons are never offered, so no distractor or sentence can be unseen.
 */
function knownPool(planned: string[], lessons: readonly LessonInfo[], active: LessonInfo | undefined): string[] {
  const at = active ? lessons.findIndex((l) => l.id === active.id) : -1;
  const passed = at < 0 ? [] : lessons.slice(0, at).flatMap((l) => l.conceptIds);
  return [...new Set([...planned, ...(active?.conceptIds ?? []), ...passed])];
}

interface Prepared {
  ctx: GenContext; lessonId: string | null; lesson: Lesson | null; planned: string[]; newIds: string[]; pool: string[]; tiers: string[];
  /** The active lesson's grammar points: their declared generators feed games of matching shape. */
  grammar: GrammarPoint[];
}

function prepare(input: PlanInput, size?: number): Prepared {
  const rng = seededRng(input.seed);
  const lessons = lessonsOf(input.target, input.concepts);
  const path = lessonPath(lessons, input.states);
  const active = path.find((p) => p.status === "current")?.info ?? lessons[lessons.length - 1];
  const items = buildSessionPlan({ states: input.states, lessonItemIds: active?.conceptIds ?? [], now: input.now, rng, size });
  const have = new Set(input.target.lexicon.map((l) => l.concept));
  const planned = items.map((p) => p.itemId).filter((id) => have.has(id));
  const ctx: GenContext = {
    ...createContext(input.target, input.source, input.concepts, rng), uiLang: input.lang, formLabel: formLabeller(input.lang),
  };
  // A dialogue lesson feeds its games from its own lines and questions (see generators/dialogue.ts).
  if (active?.lesson.dialogue !== undefined) ctx.dialogue = findDialogue(input.target.dialogues, active.lesson.dialogue);
  const grammar = (active?.lesson.grammar ?? []).flatMap((id) => input.target.grammar.filter((g) => g.id === id));
  return {
    ctx, lessonId: active?.id ?? null, lesson: active?.lesson ?? null, planned,
    newIds: items.filter((p) => p.kind === "new").map((p) => p.itemId),
    pool: knownPool(planned, lessons, active),
    tiers: allowedTiers(lessonMastery(active?.gateIds ?? [], input.states)),
    grammar,
  };
}

const build = (meta: GameMeta, p: Prepared): PlannedGame | null => {
  const items = generateLessonItems(meta, p.ctx, p.pool, p.grammar, p.planned.length);
  return items.length ? { meta, items } : null;
};

/** 3-5 games chosen by the recommender among those the course can actually feed with items and the learner's tiers allow. */
export function planSession(input: PlanInput): SessionPlan {
  const p = prepare(input);
  const games = (input.games ?? GAMES).filter((g) => p.tiers.includes(g.tier));
  const playable = input.isPlayable ?? isImplemented;
  const built = new Map<string, PlannedGame>();
  for (const g of games) {
    if (!playable(g.id)) continue;
    const pg = build(g, p);
    if (pg) built.set(g.id, pg);
  }
  const count = Math.min(cfg.maxGames, Math.max(cfg.minGames, input.prefs.gameCount ?? cfg.gamesPerSession));
  const rng = seededRng(input.seed ^ 0x9e3779b9);
  const recent = [...(input.recentGameIds ?? [])];
  const chosen: PlannedGame[] = [];
  while (chosen.length < count) {
    const rec: RecommendInput = {
      games: [...built.values()].filter((b) => !chosen.includes(b)).map((b) => b.meta),
      weakness: input.weakness ?? {}, prefs: input.prefs.game, admin: input.prefs.admin, recentGameIds: recent,
    };
    const next = pickNextGame(rec, rng);
    if (!next) break;
    chosen.push(built.get(next.id)!);
    recent.push(next.id);
  }
  const learn = p.lesson ? learnCards(p.lesson, input.target, input.concepts) : [];
  return { lessonId: p.lessonId, plannedIds: p.planned, newIds: p.newIds, games: chosen, mode: "recommended", learn };
}

/** Free play: one chosen game fed with the same due/new words. Null when the course cannot feed it. */
export function planFreePlay(input: PlanInput, gameId: string): SessionPlan | null {
  const meta = (input.games ?? GAMES).find((g) => g.id === gameId);
  if (!meta) return null;
  const p = prepare(input, cfg.freePlayItems);
  const pg = build(meta, p);
  return pg ? { lessonId: p.lessonId, plannedIds: p.planned, newIds: p.newIds, games: [pg], mode: "free" } : null;
}

/** Games that are enabled by prefs/admin flags and that the course can feed — the free-play grid. */
export function freePlayGames(input: PlanInput): GameMeta[] {
  const p = prepare(input, cfg.freePlayItems);
  const off = (g: GameMeta) =>
    input.prefs.game.disabledGames.includes(g.id) || input.prefs.game.disabledThemes.includes(g.theme) ||
    !!input.prefs.admin?.disabledGames.includes(g.id) || !!input.prefs.admin?.disabledThemes.includes(g.theme);
  const playable = input.isPlayable ?? isImplemented;
  // Availability only: ask for each game's minimum number of items, not a full session's worth.
  const feedable = (g: GameMeta) => generateLessonItems(g, p.ctx, p.pool, p.grammar, 0).length > 0;
  // Free play is the learner's explicit choice: not tier-gated (only recommended sessions are), still known words only.
  return (input.games ?? GAMES).filter((g) => !off(g) && playable(g.id) && feedable(g));
}
