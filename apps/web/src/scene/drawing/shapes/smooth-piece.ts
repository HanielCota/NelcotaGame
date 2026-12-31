import { Vector3 } from "three";

/** Points closer than this would divide by almost nothing. */
const SMALLEST_PACE = 1e-4;

/** The square root of the length, which takes a curve through uneven points without loops. */
function paceOf(chord: Vector3, whenStill: number): number {
  const pace = Math.sqrt(chord.length());

  return pace < SMALLEST_PACE ? whenStill : pace;
}

/**
 * One piece of the smooth curve that `CatmullRomCurve3` draws through many points. That class
 * measures the piece again for each point of it and leaves garbage behind, which is too much for a
 * curve that is drawn again in every picture. This one measures once and creates nothing.
 */
export class SmoothPiece {
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly chord = new Vector3();
  private readonly beside = new Vector3();
  private readonly leaving = new Vector3();
  private readonly arriving = new Vector3();

  /** Goes from one point to the next. An end of the whole curve has nothing beside it. */
  follow(from: Vector3, to: Vector3, before = from, after = to): void {
    this.from.copy(from);
    this.to.copy(to);
    this.chord.subVectors(to, from);
    this.beside.subVectors(from, before);
    this.writeTangent(before === from ? this.chord : this.beside, this.leaving);
    this.beside.subVectors(after, to);
    this.writeTangent(after === to ? this.chord : this.beside, this.arriving);
  }

  /** From 0, where the piece starts, to 1, where it ends. */
  writePoint(share: number, into: Vector3): void {
    const squared = share * share;
    const cubed = squared * share;

    into
      .copy(this.from)
      .multiplyScalar(2 * cubed - 3 * squared + 1)
      .addScaledVector(this.leaving, cubed - 2 * squared + share)
      .addScaledVector(this.to, 3 * squared - 2 * cubed)
      .addScaledVector(this.arriving, cubed - squared);
  }

  private writeTangent(beside: Vector3, into: Vector3): void {
    const pace = paceOf(this.chord, 1);
    const paceBeside = paceOf(beside, pace);
    const share = pace / (pace + paceBeside);

    into
      .copy(beside)
      .multiplyScalar(pace / paceBeside - share)
      .addScaledVector(this.chord, 1 - share);
  }
}
