import { type BufferGeometry, CatmullRomCurve3, MathUtils, TubeGeometry, Vector3 } from "three";

import type { Point } from "./limb";

const SIDES = 9;
const PIECES_PER_POINT = 5;
const KNOTS = 0.14;

interface RootPlan {
  /** The places where it passes. */
  readonly way: readonly Point[];
  /** How wide it is where it starts and where it ends. */
  readonly near: number;
  readonly far: number;
}

/** A long piece of wood that bends, gets thinner and is never perfectly round. */
export function createRoot({ way, near, far }: RootPlan): BufferGeometry {
  const curve = new CatmullRomCurve3(way.map((place) => new Vector3(...place)));
  const pieces = way.length * PIECES_PER_POINT;
  const root = new TubeGeometry(curve, pieces, 1, SIDES);
  const corners = root.getAttribute("position");
  const corner = new Vector3();
  const middle = new Vector3();

  for (let index = 0; index < corners.count; index += 1) {
    const piece = Math.floor(index / (SIDES + 1));
    const side = (index % (SIDES + 1)) % SIDES; // the last side is the first one again
    const share = piece / pieces;
    const knot = 1 + Math.sin(side * 2.4 + piece * 0.9) * KNOTS;

    curve.getPointAt(share, middle);
    corner
      .fromBufferAttribute(corners, index)
      .sub(middle)
      .multiplyScalar(MathUtils.lerp(near, far, share) * knot)
      .add(middle);
    corners.setXYZ(index, corner.x, corner.y, corner.z);
  }

  return root;
}
