import type { InputAction } from "./input";
import type { CountdownTimer } from "./timer";
import type { GameInstance, GameResult } from "../types";

export type RuntimeState = "countdown" | "running" | "paused" | "finished";

export interface RuntimeOptions {
  gameId: string;
  instance: GameInstance;
  timer: CountdownTimer;
  countdownMs: number;
  maxFrameMs: number;
  onResult: (result: GameResult) => void;
  onState?: (state: RuntimeState, countdownRemainingMs: number) => void;
}

/** Pixi-free state machine: countdown -> running <-> paused -> finished (result emitted exactly once). */
export class GameRuntime {
  private state: RuntimeState = "countdown";
  private countdownLeft: number;
  private ranMs = 0;
  private lastCountdownSec = -1;

  constructor(private readonly o: RuntimeOptions) {
    this.countdownLeft = o.countdownMs;
    this.emitState();
  }

  get current(): RuntimeState { return this.state; }
  get countdownSec(): number { return Math.ceil(this.countdownLeft / 1000); }

  tick(rawDtMs: number): void {
    if (this.state === "paused" || this.state === "finished") return;
    const dt = Math.min(Math.max(rawDtMs, 0), this.o.maxFrameMs); // tab switches must not skip the game
    if (this.state === "countdown") {
      this.countdownLeft = Math.max(0, this.countdownLeft - dt);
      this.o.instance.update(dt, false);
      if (this.countdownLeft <= 0) {
        this.state = "running";
        this.o.instance.start();
        this.emitState();
      } else if (this.countdownSec !== this.lastCountdownSec) {
        this.emitState();
      }
      return;
    }
    this.o.timer.tick(dt);
    this.ranMs += dt;
    this.o.instance.update(dt, true);
    if (this.o.timer.expired || this.o.instance.isOver()) this.finish();
  }

  input(action: InputAction): void {
    if (action.type === "pause") {
      if (this.state === "paused") this.resume();
      else this.pause();
      return;
    }
    if (this.state === "running") this.o.instance.handle(action);
  }

  pause(): void {
    if (this.state !== "running" && this.state !== "countdown") return;
    this.resumeTo = this.state;
    this.state = "paused";
    this.o.timer.pause();
    this.emitState();
  }

  resume(): void {
    if (this.state !== "paused") return;
    this.state = this.resumeTo;
    this.o.timer.resume();
    this.emitState();
  }

  private resumeTo: "countdown" | "running" = "running";

  private finish(): void {
    this.state = "finished";
    this.o.onResult({ ...this.o.instance.result(), gameId: this.o.gameId, durationMs: Math.round(this.ranMs) });
    this.emitState();
  }

  private emitState(): void {
    this.lastCountdownSec = this.countdownSec;
    this.o.onState?.(this.state, this.countdownLeft);
  }

  destroy(): void {
    this.state = "finished";
    this.o.instance.destroy();
  }
}
