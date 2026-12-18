import { useMemo } from "react";
import { useUiLang } from "../i18n";
import { createAudioPlayer } from "../games/engine/audio";
import { makeTr } from "./progress/text";
import { ProgressView } from "./progress/ProgressView";
import { useProgressData } from "./progress/useProgressData";
import type { VocabRow } from "./progress/derive";

const audioUrl = (lang: string, conceptId: string): string => `${import.meta.env.BASE_URL}assets/audio/${lang}/${conceptId}.ogg`;

export function ProgressPage() {
  const lang = useUiLang();
  const data = useProgressData();
  const player = useMemo(() => createAudioPlayer(), []);
  // Local speech is the fallback when the file is missing; nothing happens when neither is available.
  const play = (target: string, row: VocabRow) =>
    void player.play({ url: row.hasAudio ? audioUrl(target, row.conceptId) : undefined, text: row.lemma, lang: target });
  return (
    <div className="pb-view">
      <h1 className="pb-view__title">{makeTr(lang)("title")}</h1>
      <ProgressView data={data} lang={lang} onPlayWord={play} />
    </div>
  );
}
