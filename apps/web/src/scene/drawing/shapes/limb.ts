import { type BufferGeometry, CylinderGeometry, Quaternion, Vector3 } from "three";

export type Point = readonly [x: number, y: number, z: number];

/** From one point to the next, and how wide it is at both. */
export type Limb = readonly [from: Point, to: Point, near: number, far: number];

const SIDES = 7;
const UP = new Vector3(0, 1, 0);

/** A branch, a leg or a horn: a straight piece that gets thinner. */
export function createLimb([from, to, near, far]: Limb): BufferGeometry {
  const start = new Vector3(...from);
  const way = new Vector3(...to).sub(start);
  const meters = way.length();

  return new CylinderGeometry(far, near, meters, SIDES)
    .translate(0, meters / 2, 0)
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize()))
    .translate(start.x, start.y, start.z);
}
