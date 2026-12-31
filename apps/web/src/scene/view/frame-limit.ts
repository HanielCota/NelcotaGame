/** The screen is never exact, so a picture may come this much before its time, in milliseconds. */
const EARLY_MS = 2;

/** Skips pictures, so the graphics card rests between the ones that are drawn. */
export class FrameLimit {
  private nextMs = 0;

  /** If the picture of this moment is drawn. A limit of zero draws all of them. */
  takes(nowMs: number, perSecond: number): boolean {
    if (perSecond === 0) {
      this.nextMs = nowMs;

      return true;
    }

    if (nowMs < this.nextMs - EARLY_MS) {
      return false;
    }

    const gapMs = 1000 / perSecond;

    // From the moment when it should have come, or a screen of 144 Hz would lose some pictures more.
    // After a pause there is nothing to make up for.
    this.nextMs = nowMs - this.nextMs > gapMs ? nowMs + gapMs : this.nextMs + gapMs;

    return true;
  }
}
