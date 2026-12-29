import { BoxGeometry, Matrix4, Quaternion, Vector3 } from "three";

const FORWARD = new Vector3(1, 0, 0);

/** One straight piece of rope is 1 meter long, and each place stretches it. */
export const ROPE_PIECE = new BoxGeometry(1, 0.03, 0.03);

export interface HangingRope {
  from: Vector3;
  to: Vector3;
  sagMeters: number;
  pieces: number;
}

/** The points of a rope that hangs a little in the middle. */
export function pointsOfRope({ from, to, sagMeters, pieces }: HangingRope): Vector3[] {
  return Array.from({ length: pieces + 1 }, (_, index) => {
    const along = index / pieces;
    const point = from.clone().lerp(to, along);

    point.y -= Math.sin(along * Math.PI) * sagMeters;

    return point;
  });
}

/** One piece of rope from each point to the next. */
export function ropePieces(points: Vector3[]): Matrix4[] {
  return points.slice(1).map((point, index) => {
    const before = points[index] ?? point;
    const along = point.clone().sub(before);

    return new Matrix4().compose(
      before.clone().lerp(point, 0.5),
      new Quaternion().setFromUnitVectors(FORWARD, along.clone().normalize()),
      new Vector3(along.length() * 1.02, 1, 1),
    );
  });
}
