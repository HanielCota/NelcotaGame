const SAMPLE_MS = 1000;

/** Count actual frame intervals, including time that the simulation skips after a stall. */
export class FrameRate {
  private start: number | null = null;
  private frames = 0;

  reset(): void {
    this.start = null;
    this.frames = 0;
  }

  /** Null until another full second has passed. */
  count(nowMs: number): number | null {
    if (this.start === null) {
      this.start = nowMs;

      return null;
    }

    this.frames += 1;

    const elapsed = nowMs - this.start;

    if (elapsed < SAMPLE_MS) {
      return null;
    }

    const fps = Math.round((this.frames * 1000) / elapsed);

    this.start = nowMs;
    this.frames = 0;

    return fps;
  }
}
