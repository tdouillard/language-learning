import { useEffect, useMemo, useState } from "react";
import { GameHost } from "../games/engine/GameHost";
import { createContext, generateItems } from "../content/generators";
import { createContentLoader } from "../content/loader";
import type { Concept, LanguageBundle } from "../content/types";
import { GAMES, isImplemented, loadGame } from "../games/registry";
import type { GameDefinition } from "../games/types";
import { seededRng } from "../learning/rng";
import { tr } from "./play/tr";
import "./play/play.css";

const LANG = "en" as const;
const SAMPLE_SEED = 42;
const loader = createContentLoader();

interface Loaded { concepts: Concept[]; target: LanguageBundle; source: LanguageBundle }

/** Dev-only playground (route /dev/games): launch an implemented game on real content, in a bare GameHost. */
export function DevGames() {
  const [targetCode, setTargetCode] = useState("de");
  const [gameId, setGameId] = useState("order-up");
  const [data, setData] = useState<Loaded | null>(null);
  const [definition, setDefinition] = useState<GameDefinition | null>(null);
  const [run, setRun] = useState(0);
  const [last, setLast] = useState<string>("");

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let live = true;
    const source = targetCode === "en" ? "de" : "en";
    void Promise.all([loader.concepts(), loader.language(targetCode), loader.language(source)])
      .then(([concepts, target, src]) => live && setData({ concepts, target, source: src }));
    return () => { live = false; };
  }, [targetCode]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let live = true;
    setDefinition(null);
    loadGame(gameId).then((d) => live && setDefinition(d), () => live && setDefinition(null));
    return () => { live = false; };
  }, [gameId]);

  // Stable reference: GameHost restarts the game whenever `items` changes. `run` re-rolls on demand.
  const items = useMemo(() => {
    const meta = GAMES.find((g) => g.id === gameId);
    if (!data || !meta) return [];
    const ctx = createContext(data.target, data.source, data.concepts, seededRng(SAMPLE_SEED + run));
    return generateItems(meta, ctx, data.target.lexicon.map((l) => l.concept), meta.maxItems);
  }, [data, gameId, run]);

  if (!import.meta.env.DEV) return null;
  return (
    <section className="dev-games">
      <h1 className="pb-view__title">{tr("dev.games.title", LANG)}</h1>
      <ul className="dev-games__list">
        {GAMES.map((g) => (
          <li key={g.id}>
            <button type="button" className="pb-btn pb-btn--ghost pb-btn--sm" disabled={!isImplemented(g.id)} aria-pressed={g.id === gameId} onClick={() => setGameId(g.id)}>
              {tr(g.titleKey, LANG)} {isImplemented(g.id) ? "" : `(${tr("dev.games.todo", LANG)})`}
            </button>
          </li>
        ))}
      </ul>
      <div className="pb-btn-row">
        {["de", "nl", "en"].map((c) => (
          <button key={c} type="button" className="pb-btn" aria-pressed={c === targetCode} onClick={() => setTargetCode(c)}>{c}</button>
        ))}
        <button type="button" className="pb-btn pb-btn--primary" onClick={() => setRun((n) => n + 1)}>{tr("dev.games.restart", LANG)}</button>
      </div>
      <p className="pb-muted" role="status">{tr("dev.games.items", LANG, { n: items.length })} {last}</p>
      <div className="dev-games__stage">
        {definition && items.length > 0 && (
          <GameHost
            key={`${gameId}-${targetCode}-${run}`} definition={definition} items={items} lang={targetCode} seed={SAMPLE_SEED}
            onResult={(r) => setLast(`${r.score} pts, ${r.itemResults.filter((i) => i.correct).length}/${r.itemResults.length}`)}
            labels={{ pause: tr("play.pause", LANG), resume: tr("play.resume", LANG) }}
          />
        )}
      </div>
    </section>
  );
}

export default DevGames;
