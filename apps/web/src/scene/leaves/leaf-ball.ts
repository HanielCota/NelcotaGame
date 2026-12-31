import { type BufferGeometry, Color, IcosahedronGeometry, Vector3 } from "three";

import { PaintedShape } from "../drawing/shapes/painted-shape";

const RIM_SIZE = 1.13;
const COVER = 5.9; // how much the leaves together cover the ball
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // spreads points evenly over a sphere
const CORE_RADIUS = 0.86;

export interface LeafPaint {
  top: string;
  bottom: string;
  core: string;
}

interface LeafLook {
  paint: LeafPaint;
  meters: number;
}

/** Half of the edge of a leaf, from the root to the tip: how far along, and how wide. */
const EDGE = [
  { along: -0.5, wide: 0 },
  { along: -0.22, wide: 0.27 },
  { along: 0.2, wide: 0.34 },
  { along: 0.5, wide: 0 },
] as const;

/** A rounded leaf that lies on the ball like a roof tile, with a dark rim, half in the shade. */
function addLeaf(ball: PaintedShape, outward: Vector3, index: number, look: LeafLook): void {
  const size = look.meters * (0.88 + ((index * 7) % 5) * 0.07);
  const down = new Vector3(0, -1, 0).addScaledVector(outward, outward.y).normalize();
  const side = new Vector3().crossVectors(outward, down);
  const lean = side.multiplyScalar((((index * 13) % 7) / 7 - 0.5) * 1.7);
  const along = down.add(lean).normalize();
  const across = new Vector3().crossVectors(outward, along);

  // The light comes from above, so the paint follows the height.
  const light = new Color(look.paint.bottom).lerp(new Color(look.paint.top), (outward.y + 1) / 2);
  const dark = light.clone().multiplyScalar(0.86);
  const rim = new Color(look.paint.core);

  const pointAt = (step: number, way: number, grow: number): Vector3 => {
    const { along: ahead, wide } = EDGE[step] ?? EDGE[0];
    const height = 1 + (ahead + 0.5) * 0.17 - wide * 0.12 - (grow - 1) * 0.12;

    return outward
      .clone()
      .multiplyScalar(height)
      .addScaledVector(along, ahead * size * grow)
      .addScaledVector(across, wide * way * size * grow);
  };

  for (const [way, color] of [
    [1, light],
    [-1, dark],
  ] as const) {
    for (const [grow, paint] of [
      [RIM_SIZE, rim],
      [1, color],
    ] as const) {
      const [root, low, high, tip] = [0, 1, 2, 3].map((step) => pointAt(step, way, grow));

      if (root === undefined || low === undefined || high === undefined || tip === undefined) {
        return;
      }

      // The second half is a mirror of the first, so its corners go in the opposite order.
      const corners =
        way > 0 ? [root, high, low, root, tip, high] : [root, low, high, root, high, tip];

      ball.addTriangle(corners.slice(0, 3), paint, outward);
      ball.addTriangle(corners.slice(3), paint, outward);
    }
  }
}

function addCore(ball: PaintedShape, paint: LeafPaint): void {
  const core = new IcosahedronGeometry(CORE_RADIUS, 1).getAttribute("position");
  const shadow = new Color(paint.core);

  for (let first = 0; first < core.count; first += 3) {
    const corners = [0, 1, 2].map((step) => new Vector3().fromBufferAttribute(core, first + step));
    const outward = corners.reduce((sum, corner) => sum.add(corner), new Vector3()).normalize();

    ball.addTriangle(corners, shadow, outward);
  }
}

/** A round mass of leaves with a radius of about 1 meter. Bushes and tree crowns are made of these. */
export function createLeafBall(paint: LeafPaint, leaves: number): BufferGeometry {
  const ball = new PaintedShape();

  addCore(ball, paint);

  const look = { paint, meters: COVER / Math.sqrt(leaves) };

  for (let index = 0; index < leaves; index += 1) {
    const height = 1 - ((index + 0.5) / leaves) * 1.75; // nobody sees the leaves underneath
    const radius = Math.sqrt(1 - height * height);
    const angle = index * GOLDEN_ANGLE;

    addLeaf(
      ball,
      new Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius),
      index,
      look,
    );
  }

  return ball.build();
}
