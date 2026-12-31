import { type BufferGeometry, Color, CylinderGeometry, DoubleSide, Vector3 } from "three";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { PaintedShape } from "../../drawing/shapes/painted-shape";
import type { ThingPart } from "./thing";

const LOGS = 5;
const LOG_METERS = 3.6;
const MAST_METERS = 3.7;

/** The sail is one big triangle, a little full of wind, with a stripe in the middle. */
function createSail(): BufferGeometry {
  const top = new Vector3(0, MAST_METERS, -0.35);
  const foot = new Vector3(0, 0.7, -0.35);
  const end = new Vector3(0.25, 0.85, 2.1);
  const between = (from: Vector3, to: Vector3, share: number): Vector3 =>
    from.clone().lerp(to, share);
  const sail = new PaintedShape();
  const cream = new Color("#fbf1d8");
  const red = new Color("#e0563c");

  sail.addTriangle([top, between(foot, top, 0.6), between(end, top, 0.6)], cream);
  sail.addQuad(
    [between(foot, top, 0.6), between(end, top, 0.6)],
    [between(foot, top, 0.35), between(end, top, 0.35)],
    red,
  );
  sail.addQuad([between(foot, top, 0.35), between(end, top, 0.35)], [foot, end], cream);

  return sail.build();
}

/** The raft of the fishermen of this coast, with its sail up. */
export function createRaft(): ThingPart[] {
  const logs = Array.from({ length: LOGS }, (_, index) =>
    dye(new CylinderGeometry(0.17, 0.15, LOG_METERS, 8), index % 2 === 0 ? "#b98a57" : "#a2753f")
      .rotateX(Math.PI / 2)
      .translate((index - (LOGS - 1) / 2) * 0.31, 0.08, 0),
  );
  const mast = dye(new CylinderGeometry(0.045, 0.06, MAST_METERS, 7), "#8a5f38").translate(
    0,
    MAST_METERS / 2,
    -0.4,
  );

  return [
    {
      geometry: joinShapes([...logs, mast, createSail()]),
      material: createToonPaint({ vertexColors: true, side: DoubleSide }),
    },
  ];
}
