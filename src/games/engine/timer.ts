/** Countdown clock driven by explicit ticks (no wall clock, so it is pausable and testable). */
export class CountdownTimer {
  private left: number;
  private paused = false;

  constructor(readonly totalMs: number) {
    this.left = totalMs;
  }

  tick(dtMs: number): void {
    if (this.paused || dtMs <= 0) return;
    this.left = Math.max(0, this.left - dtMs);
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  reset(): void { this.left = this.totalMs; this.paused = false; }

  get isPaused(): boolean { return this.paused; }
  get remainingMs(): number { return this.left; }
  get elapsedMs(): number { return this.totalMs - this.left; }
  get expired(): boolean { return this.left <= 0; }
  /** 1 = full, 0 = expired. */
  get fraction(): number { return this.totalMs > 0 ? this.left / this.totalMs : 0; }
  /** Whole seconds remaining, rounded up (for "3, 2, 1" and HUD clocks). */
  get remainingSec(): number { return Math.ceil(this.left / 1000); }
}
