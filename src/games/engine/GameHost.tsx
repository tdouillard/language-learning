import { useEffect, useRef, useState } from "react";
/* The CSP forbids eval, so Pixi must use its eval-free shader path (import before pixi.js). */
import "pixi.js/unsafe-eval";
import { Application, TextureStyle } from "pixi.js";
import "./GameHost.css";
import { ENGINE_CONFIG, THEMES, TUNING } from "../config";
import type { GameDefinition, GameItem, GameResult } from "../types";
import { createAudioPlayer } from "./audio";
import type { AudioPlayer } from "./audio";
import { bindInput } from "./input";
import { hexToNumber } from "./pixel";
import { createRng } from "./rng";
import { GameRuntime } from "./runtime";
import type { RuntimeState } from "./runtime";
import { computeLayout } from "./scaling";
import { CountdownTimer } from "./timer";

export interface GameHostLabels { pause: string; resume: string }

export interface GameHostProps {
  definition: GameDefinition;
  /** Keep referentially stable (memoize): a new array restarts the game. */
  items: GameItem[];
  lang: string;
  onResult: (result: GameResult) => void;
  seed?: number;
  reducedMotion?: boolean;
  audio?: AudioPlayer;
  /** Translated by the caller (src/i18n); used for accessible names only. */
  labels?: GameHostLabels;
}

interface View { state: RuntimeState; countdownSec: number }

export function GameHost({ definition, items, lang, onResult, seed, reducedMotion = false, audio, labels }: GameHostProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<GameRuntime | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [view, setView] = useState<View>({ state: "countdown", countdownSec: Math.ceil(ENGINE_CONFIG.countdownMs / 1000) });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let teardown = () => {};

    void (async () => {
      TextureStyle.defaultOptions.scaleMode = "nearest";
      const rect = host.getBoundingClientRect();
      const layout = computeLayout(rect.width, rect.height, ENGINE_CONFIG);
      const app = new Application();
      await app.init({
        width: layout.width, height: layout.height, resolution: 1, antialias: false,
        roundPixels: true, backgroundAlpha: 1, background: 0x000000,
      });
      if (disposed) {
        app.destroy(true, { children: true });
        return;
      }
      host.appendChild(app.canvas);
      const place = () => {
        const r = host.getBoundingClientRect();
        const l = computeLayout(r.width, r.height, ENGINE_CONFIG, layout.portrait);
        app.canvas.style.width = `${l.cssWidth}px`;
        app.canvas.style.height = `${l.cssHeight}px`;
      };
      place();
      const resize = new ResizeObserver(place);
      resize.observe(host);

      const durationMs = definition.durationSec[0] * 1000;
      const timer = new CountdownTimer(durationMs);
      const player = audio ?? createAudioPlayer();
      const instance = definition.create({
        items, lang, audio: player, rng: createRng(seed ?? Date.now()), config: TUNING[definition.id] ?? {},
        scoring: ENGINE_CONFIG.scoring, timer, palette: THEMES[definition.theme].palette.map(hexToNumber),
        width: layout.width, height: layout.height, portrait: layout.portrait, reducedMotion,
      });
      app.stage.addChild(instance.view);
      const runtime = new GameRuntime({
        gameId: definition.id, instance, timer, countdownMs: ENGINE_CONFIG.countdownMs, maxFrameMs: ENGINE_CONFIG.maxFrameMs,
        onResult: (r) => onResultRef.current(r),
        onState: (state, left) => setView({ state, countdownSec: Math.ceil(left / 1000) }),
      });
      runtimeRef.current = runtime;
      const unbind = bindInput(host, app.canvas, layout, (a) => runtime.input(a));
      const onBlur = () => runtime.pause();
      window.addEventListener("blur", onBlur);
      app.ticker.add((t) => runtime.tick(t.deltaMS));
      host.focus();

      teardown = () => {
        window.removeEventListener("blur", onBlur);
        unbind();
        resize.disconnect();
        player.stop();
        runtimeRef.current = null;
        runtime.destroy();
        app.destroy(true, { children: true });
      };
    })();

    return () => {
      disposed = true;
      teardown();
    };
  }, [definition, items, lang, seed, reducedMotion, audio]);

  const paused = view.state === "paused";
  return (
    <div className="game-host" ref={hostRef} tabIndex={0}>
      {view.state === "countdown" && <div className="game-host__overlay" aria-hidden="true">{view.countdownSec}</div>}
      {paused && (
        <button type="button" className="game-host__overlay game-host__overlay--paused" aria-label={labels?.resume}
          onClick={() => runtimeRef.current?.resume()}>▶</button>
      )}
      {!paused && view.state !== "finished" && (
        <button type="button" className="game-host__btn" aria-label={labels?.pause}
          onClick={() => runtimeRef.current?.pause()}>⏸</button>
      )}
    </div>
  );
}
