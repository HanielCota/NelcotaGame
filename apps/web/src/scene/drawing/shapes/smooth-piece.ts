import { CatmullRomCurve3, type Vector3 } from "three";

/** The adjacent samples bend this segment. A missing neighbor marks the end of a cut. */
export class SmoothPiece {
  private readonly curve = new CatmullRomCurve3();
  private start = 0;

  follow(from: Vector3, to: Vector3, before?: Vector3, after?: Vector3): void {
    const { points } = this.curve;

    points.length = 0;

    if (before !== undefined) {
      points.push(before);
    }

    this.start = points.length;
    points.push(from, to);

    if (after !== undefined) {
      points.push(after);
    }
  }

  writePoint(share: number, into: Vector3): void {
    this.curve.getPoint((this.start + share) / (this.curve.points.length - 1), into);
  }
}
