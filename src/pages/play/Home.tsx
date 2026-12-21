import type { Localized } from "../../content/types";
import type { UiLang } from "../../i18n";
import type { GameMeta } from "../../games/types";
import { THEME_IDS } from "../../games/types";
import type { PathStep } from "../../session/plan";
import { tr } from "./tr";

export const localized = (l: Localized | undefined, lang: UiLang): string => l?.[lang] ?? l?.en ?? "";
const PCT = 100;

/** Consecutive path steps that share a unit, in path order. */
function groupByUnit(path: PathStep[]): { unitId: string; steps: PathStep[] }[] {
  const groups: { unitId: string; steps: PathStep[] }[] = [];
  for (const step of path) {
    const last = groups[groups.length - 1];
    if (last && last.unitId === step.info.unitId) last.steps.push(step);
    else groups.push({ unitId: step.info.unitId, steps: [step] });
  }
  return groups;
}

interface HomeProps {
  lang: UiLang;
  path: PathStep[];
  free: GameMeta[];
  onStart: () => void;
  onFree: (gameId: string) => void;
}

/** One primary action (start the session), then the lesson path, then the free-play grid. */
export function Home({ lang, path, free, onStart, onFree }: HomeProps) {
  return (
    <div className="pb-stack play">
      <button type="button" className="pb-btn pb-btn--primary pb-btn--lg pb-btn--block play__cta" onClick={onStart}>
        {tr("btn.play", lang)}
      </button>

      <section className="pb-card pb-card--pad" aria-labelledby="play-path">
        <h2 className="pb-card__title" id="play-path">{tr("play.path.title", lang)}</h2>
        {groupByUnit(path).map(({ unitId, steps }) => (
          <div key={unitId} className="play-unit">
            <h3 className="pb-eyebrow">{localized(steps[0]!.info.unit.title, lang)}</h3>
            {steps[0]!.info.unit.goal && <p className="pb-muted pb-small play-unit__goal">{tr("play.goal", lang, { goal: localized(steps[0]!.info.unit.goal, lang) })}</p>}
            <ol className="play-path">
              {steps.map(({ info, status, mastery }) => (
                <li key={info.id} className={`play-path__step play-path__step--${status}`} aria-current={status === "current" ? "step" : undefined}>
                  <span className="play-path__dot" aria-hidden="true">{status === "done" ? "✓" : status === "locked" ? "🔒" : "●"}</span>
                  <span className="play-path__name">{localized(info.lesson.title, lang) || info.id}</span>
                  <span className="pb-tag pb-tag--flat">{tr(`play.status.${status}`, lang)}</span>
                  <span className="pb-muted pb-small">{tr("play.mastery", lang, { pct: Math.round(mastery * PCT) })}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      <section className="pb-card pb-card--pad" aria-labelledby="play-free">
        <h2 className="pb-card__title" id="play-free">{tr("play.free.title", lang)}</h2>
        {free.length === 0 && <p className="pb-muted">{tr("play.free.empty", lang)}</p>}
        {THEME_IDS.map((theme) => {
          const games = free.filter((g) => g.theme === theme);
          if (games.length === 0) return null;
          return (
            <div key={theme} className="play-theme">
              <h3 className="pb-eyebrow">{tr(`play.theme.${theme}`, lang)}</h3>
              <div className="play-grid">
                {games.map((g) => (
                  <button key={g.id} type="button" className="pb-btn play-grid__game" onClick={() => onFree(g.id)}>
                    {tr(g.titleKey, lang)}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
