import type { Pose } from "../pose";
import type { Move, PlayedMove } from "./moves";

/** What a body does on its own, while who plays asks for nothing. */
export type GestureKind = Extract<Move, "rise" | "cheer">;

/** Who is in the middle of a strike cheers after it, but not much later. */
const PATIENCE_SECONDS = 4;

/** Faster than this the body has somewhere to go, and leaves the gesture. */
const STILL_SPEED = 0.3;

/** Gets up after a fall and cheers for a victory. Any order of who plays comes first. */
export class Gestures {
  private readonly lengths: Readonly<Record<GestureKind, number>>;
  private now: { move: GestureKind; seconds: number } | null = null;
  private cheerLeft = 0;
  private wasFallen = false;

  constructor(lengths: Readonly<Record<GestureKind, number>>) {
    this.lengths = lengths;
  }

  cheer(): void {
    this.cheerLeft = PATIENCE_SECONDS;
  }

  /** The gesture of this picture, or null while the body has something else to do. */
  follow({ action, speed }: Pose, seconds: number): PlayedMove | null {
    const isRising = this.wasFallen && action.kind === "free";

    this.wasFallen = action.kind === "fallen";
    this.cheerLeft -= seconds;

    if (action.kind !== "free" || speed > STILL_SPEED) {
      this.now = null;

      return null;
    }

    if (isRising) {
      this.now = { move: "rise", seconds: 0 };

      return this.now;
    }

    if (this.now !== null) {
      this.now = { ...this.now, seconds: this.now.seconds + seconds };
    }

    if (this.now !== null && this.now.seconds >= this.lengths[this.now.move]) {
      this.now = null;
    }

    if (this.now === null && this.cheerLeft > 0) {
      this.now = { move: "cheer", seconds: 0 };
      this.cheerLeft = 0;
    }

    return this.now;
  }
}
