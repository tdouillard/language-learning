import type {
  ChoiceItem, GameItem, ListenChooseItem, PairItem, SpellItem,
} from "../../games/types";
import cfg from "./generators.config.json";
import {
  articleFeature, articleFor, audioUrl, entriesFor, itemId, placeAnswer, sample, withArticle,
} from "./context";
import type { Entry, GenContext } from "./context";

/** Text shown for the learner's own language side; falls back to the target lemma when there is no source. */
const meaning = (ctx: GenContext, e: Entry): string => e.gloss?.lemma ?? withArticle(ctx.target.language, e.lexeme);

/** choice: source word -> pick the target word. */
export function translationChoice(ctx: GenContext, ids: readonly string[], limit: number): ChoiceItem[] {
  const all = entriesFor(ctx, ids, true);
  const out: ChoiceItem[] = [];
  for (const e of all) {
    if (out.length >= limit) break;
    const correct = withArticle(ctx.target.language, e.lexeme);
    const wrong = sample(all, cfg.choiceOptions - 1, ctx.rng, (x) => x.conceptId === e.conceptId || x.concept?.pos !== e.concept?.pos)
      .map((x) => withArticle(ctx.target.language, x.lexeme));
    if (wrong.length === 0) continue;
    const { options, answer } = placeAnswer(correct, wrong, ctx.rng);
    out.push({ shape: "choice", id: itemId(e.conceptId, "translate"), prompt: meaning(ctx, e), options, answer, audio: audioUrl(ctx, e) });
  }
  return out;
}

/** choice: lemma -> pick its declared article (options = the feature's declared articles, no hard-coded language). */
export function articleChoice(ctx: GenContext, ids: readonly string[], limit: number): ChoiceItem[] {
  const lang = ctx.target.language;
  const feat = articleFeature(lang);
  if (!feat) return [];
  const articles = [...new Set(lang.features[feat].values.map((v) => articleFor(lang, v)).filter((a): a is string => !!a))];
  if (articles.length < 2) return [];
  const out: ChoiceItem[] = [];
  for (const e of entriesFor(ctx, ids)) {
    if (out.length >= limit) break;
    const art = articleFor(lang, e.lexeme.features[feat]);
    if (!art) continue;
    out.push({ shape: "choice", id: itemId(e.conceptId, "article"), prompt: e.lexeme.lemma, options: articles, answer: articles.indexOf(art), audio: audioUrl(ctx, e) });
  }
  return out;
}

/** listen-choose: hear the target word, pick the matching dish/picture (labelled in the source language). */
export function listenChoose(ctx: GenContext, ids: readonly string[], limit: number): ListenChooseItem[] {
  const all = entriesFor(ctx, ids, true);
  const out: ListenChooseItem[] = [];
  for (const e of all) {
    if (out.length >= limit) break;
    const wrong = sample(all, cfg.listenOptions - 1, ctx.rng, (x) => x.conceptId === e.conceptId || x.concept?.pos !== e.concept?.pos);
    if (wrong.length === 0) continue;
    const label = (x: Entry) => ({ label: meaning(ctx, x), image: x.concept?.image });
    const { options, answer } = placeAnswer(label(e), wrong.map(label), ctx.rng);
    out.push({ shape: "listen-choose", id: itemId(e.conceptId, "listen"), text: withArticle(ctx.target.language, e.lexeme), audio: audioUrl(ctx, e), options, answer });
  }
  return out;
}

/** pair: target word <-> source word (memory / connect). */
export function wordPairs(ctx: GenContext, ids: readonly string[], limit: number): PairItem[] {
  return entriesFor(ctx, ids, true).slice(0, limit).map((e) => ({
    shape: "pair", id: itemId(e.conceptId, "pair"), a: withArticle(ctx.target.language, e.lexeme), b: meaning(ctx, e), image: e.concept?.image,
  }));
}

/** spell: type the target word from its meaning. */
export function spellItems(ctx: GenContext, ids: readonly string[], limit: number): SpellItem[] {
  return entriesFor(ctx, ids, true).slice(0, limit).map((e) => ({
    shape: "spell", id: itemId(e.conceptId, "spell"), prompt: meaning(ctx, e), target: e.lexeme.lemma, audio: audioUrl(ctx, e),
  }));
}

export type VocabGenerator = (ctx: GenContext, ids: readonly string[], limit: number) => GameItem[];
