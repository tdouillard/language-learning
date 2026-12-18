import { useEffect, useState } from "react";
import type { UiLang } from "../../i18n";
import { GameHost } from "../../games/engine/GameHost";
import { loadGame } from "../../games/registry";
import type { GameDefinition, GameResult } from "../../games/types";
import type { PlannedGame } from "../../session/types";
import { tr } from "./tr";

interface Props {
  planned: PlannedGame;
  /** Language code being learned (selects the speech voice / audio folder). */
  targetLang: string;
  lang: UiLang;
  reducedMotion?: boolean;
  onResult: (r: GameResult) => void;
}

/** Lazy-loads one game's code, then hosts it. `planned.items` must stay referentially stable. */
export function GameStage({ planned, targetLang, lang, reducedMotion, onResult }: Props) {
  const [definition, setDefinition] = useState<GameDefinition | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setDefinition(null);
    setFailed(false);
    loadGame(planned.meta.id).then((d) => live && setDefinition(d), () => live && setFailed(true));
    return () => { live = false; };
  }, [planned.meta.id]);

  if (failed) return <p className="pb-alert pb-alert--bad" role="alert">{tr("play.error", lang)}</p>;
  if (!definition) return <p className="pb-muted" role="status">{tr("play.loading", lang)}</p>;
  return (
    <GameHost
      definition={definition} items={planned.items} lang={targetLang} onResult={onResult} reducedMotion={reducedMotion}
      labels={{ pause: tr("play.pause", lang), resume: tr("play.resume", lang) }}
    />
  );
}
