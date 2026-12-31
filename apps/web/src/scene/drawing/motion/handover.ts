import { wrapTurn } from "@nelcota/game";
import { MathUtils } from "three";

const SETTLES_PER_SECOND = 10;

/**
 * An angle that never jumps when one pose gives its place to another. What is missing between the
 * two goes away little by little, by the shorter side. Inside the same pose nothing is delayed.
 */
export class Handover {
  private left = 0;
  private shown = 0;

  /** The angle to draw now. A pose is new only in its first picture. */
  follow(angle: number, isNew: boolean, seconds: number): number {
    if (isNew) {
      this.left = wrapTurn(this.shown - angle);
    }

    this.left = MathUtils.damp(this.left, 0, SETTLES_PER_SECOND, seconds);
    this.shown = angle + this.left;

    return this.shown;
  }

  /** Starts again from this angle. */
  forget(angle: number): void {
    this.left = 0;
    this.shown = angle;
  }
}
