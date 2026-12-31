import { type BufferGeometry, CatmullRomCurve3, Color, Vector3 } from "three";

import { OUTLINE_COLOR } from "../drawing/paint/outline";
import { PaintedShape } from "../drawing/shapes/painted-shape";

const HALF_SPAN_METERS = 0.2;

/** The edge of each wing of the right side, from the body out and back. One is the half span. */
const FRONT_WING = [
  [0.04, 0.14],
  [0.45, 0.62],
  [0.9, 0.82],
  [1, 0.58],
  [0.74, 0.12],
  [0.34, -0.06],
] as const;
const BACK_WING = [
  [0.04, 0.02],
  [0.42, 0.04],
  [0.76, -0.16],
  [0.7, -0.54],
  [0.4, -0.7],
  [0.14, -0.36],
] as const;
const EDGE_STEPS = 12;

/** From the edge to the middle: where each ring of color starts, and how light it is. */
const DARK_EDGE = 0.74;
const LIGHT_HEART = 0.4;
const SHADE = 0.8;

const BODY_HALF_WIDTH = 0.075;
const BODY_HEIGHT = 0.09;
const TAIL = -0.55;
const HEAD = 0.36;

function addWing(shape: PaintedShape, corners: typeof FRONT_WING | typeof BACK_WING): void {
  const ink = new Color(OUTLINE_COLOR);
  const light = new Color("#ffffff"); // each butterfly brings its own tone
  const shade = light.clone().multiplyScalar(SHADE);

  for (const side of [1, -1]) {
    const points = corners.map(([x, z]) => new Vector3(x * side, 0, z));
    const edge = new CatmullRomCurve3(points, true).getPoints(EDGE_STEPS);
    const middle = new Vector3();

    for (const point of points) {
      middle.addScaledVector(point, 1 / points.length);
    }

    const ringAt = (share: number): Vector3[] =>
      edge.map((point) => middle.clone().lerp(point, share));
    const border = ringAt(DARK_EDGE);
    const heart = ringAt(LIGHT_HEART);

    edge.slice(1).forEach((point, index) => {
      const before = edge[index] ?? point;
      const borderEnd = border[index + 1] ?? point;
      const borderStart = border[index] ?? point;
      const heartEnd = heart[index + 1] ?? point;
      const heartStart = heart[index] ?? point;

      shape.addQuad([before, point], [borderStart, borderEnd], ink);
      shape.addQuad([borderStart, borderEnd], [heartStart, heartEnd], shade);
      shape.addTriangle([heartStart, heartEnd, middle], light);
    });
  }
}

/** A thin dark drop between the wings, with two feelers. */
function addBody(shape: PaintedShape): void {
  const ink = new Color(OUTLINE_COLOR);
  const tail = new Vector3(0, 0, TAIL);
  const head = new Vector3(0, 0, HEAD);
  const back = new Vector3(0, BODY_HEIGHT, 0.1);

  for (const side of [1, -1]) {
    const flank = new Vector3(BODY_HALF_WIDTH * side, 0, 0.1);
    const root = new Vector3(0.05 * side, 0, HEAD - 0.08);

    shape.addTriangle([tail, flank, back], ink);
    shape.addTriangle([flank, head, back], ink);
    shape.addTriangle([head, root, new Vector3(0.24 * side, BODY_HEIGHT, 0.78)], ink);
  }
}

/** A butterfly with its wings open, around its middle and looking to the south. */
export function createButterflyShape(): BufferGeometry {
  const shape = new PaintedShape();

  addWing(shape, BACK_WING);
  addWing(shape, FRONT_WING);
  addBody(shape);

  return shape.build().scale(HALF_SPAN_METERS, HALF_SPAN_METERS, HALF_SPAN_METERS);
}
