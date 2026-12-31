import { type BufferGeometry, CapsuleGeometry, SphereGeometry, TorusGeometry } from "three";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import type { ThingPart } from "./thing";

const RIBS = 6;

/** How deep the skin goes between two ribs, compared with the radius. */
const RIB_DEPTH = 0.16;
const QUARTER = Math.PI / 2;
const RIDGE = "#7fae5b";
const VALLEY = "#3f7244";
const SPINE = "#e9e2b0";

/** Every so often a rib has a tuft of spines, which from here is only a light spot. */
function colorOfRib(turn: number, height: number): string {
  const ridge = Math.cos(turn * RIBS);

  if (ridge < 0.2) {
    return VALLEY;
  }

  return Math.floor(height * 9) % 3 === 0 ? SPINE : RIDGE;
}

/** An upright piece with ribs, from the ground. */
function createColumn(radius: number, meters: number): BufferGeometry {
  const column = new CapsuleGeometry(radius, meters, 5, RIBS * 6, 12);
  const corners = column.getAttribute("position");

  for (let index = 0; index < corners.count; index += 1) {
    const turn = Math.atan2(corners.getX(index), corners.getZ(index));
    const rib = 1 + Math.cos(turn * RIBS) * RIB_DEPTH;

    corners.setXYZ(
      index,
      corners.getX(index) * rib,
      corners.getY(index),
      corners.getZ(index) * rib,
    );
  }

  column.computeVertexNormals();

  return dye(column, ({ x, y, z }) => colorOfRib(Math.atan2(x, z), y + meters)).translate(
    0,
    meters / 2 + radius * 0.4,
    0,
  );
}

interface Arm {
  readonly side: 1 | -1;
  readonly height: number;
  readonly reach: number;
  readonly meters: number;
}

/** It leaves the trunk to one side and then grows up, as every branch of this plant. */
function createArm({ side, height, reach, meters }: Arm): BufferGeometry[] {
  const radius = 0.15;
  const elbow = dye(new TorusGeometry(reach / 2, radius, 8, 10, QUARTER * 2), VALLEY)
    .rotateZ(Math.PI)
    .translate((side * reach) / 2, height, 0);

  return [
    elbow,
    createColumn(radius, meters).translate(side * reach, height - 0.08, 0),
    dye(new SphereGeometry(0.09, 8, 6), "#f7a8c4").translate(
      side * reach,
      height + meters + radius * 1.3,
      0,
    ),
  ];
}

/** The mandacaru: a tall green trunk with arms that point to the sky, and flowers at their ends. */
export function createCactus(): ThingPart[] {
  const pieces = [
    createColumn(0.25, 2.5),
    ...createArm({ side: 1, height: 1.15, reach: 0.62, meters: 0.95 }),
    ...createArm({ side: -1, height: 0.85, reach: 0.56, meters: 0.62 }),
    dye(new SphereGeometry(0.13, 10, 8), "#fff0d8").translate(0, 2.9, 0),
  ];

  return [
    {
      geometry: joinShapes(pieces),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
