import { BURITIS } from "@nelcota/game";
import { type BufferGeometry, Color, CylinderGeometry, Euler, Group, Vector3 } from "three";
import { attribute, positionLocal } from "three/tsl";

import { createInstances, placeMatrix } from "../drawing/instances";
import { windPush } from "../drawing/motion/wind";
import { createOutlines } from "../drawing/paint/outline";
import { createFlatPaint, createToonPaint } from "../drawing/paint/toon";
import { seasonLeaves } from "../drawing/season";
import { PaintedShape } from "../drawing/shapes/painted-shape";

const TRUNK_METERS = 5.4;
const FANS = 11;
const BLADES = 13;
const BLADE_METERS = 1.05;
const OPENING = 2.5; // radians from the first blade of a fan to the last one
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** A leaf of this palm is a fan of narrow blades at the end of a long stem. */
function addFan(shape: PaintedShape, index: number): void {
  const lift = 0.95 - (index / FANS) * 1.5; // the young ones stand up and the old ones hang
  const turn = new Euler(-lift, index * GOLDEN_ANGLE, 0, "YXZ");
  const at = (x: number, y: number, z: number): Vector3 =>
    new Vector3(x, y, z)
      .applyEuler(turn)
      .setY(new Vector3(x, y, z).applyEuler(turn).y + TRUNK_METERS);
  const heart = at(0, 0, 0.95);
  const colors = ["#8fb545", "#6f9a38"].map((color) =>
    new Color(color).multiplyScalar(1 - (index / FANS) * 0.28),
  );

  shape.addQuad(
    [at(0.03, 0, 0), at(-0.03, 0, 0)],
    [at(0.02, 0, 0.95), at(-0.02, 0, 0.95)],
    new Color("#a5aa52"),
  );

  for (let blade = 0; blade < BLADES; blade += 1) {
    const angle = (blade / (BLADES - 1) - 0.5) * OPENING;
    const reach = BLADE_METERS * (1 - Math.abs(angle) * 0.16);
    const point = (along: number, side: number, drop: number): Vector3 =>
      at(
        Math.sin(angle + side) * reach * along,
        -drop,
        0.95 + Math.cos(angle + side) * reach * along,
      );
    const color = colors[blade % 2] ?? new Color();

    shape.addTriangle([heart, point(0.62, 0.11, 0.02), point(0.62, -0.11, 0.02)], color);
    shape.addTriangle(
      [point(0.62, 0.11, 0.02), point(1, 0, 0.16), point(0.62, -0.11, 0.02)],
      color,
    );
  }
}

function createLeaves(): BufferGeometry {
  const leaves = new PaintedShape();

  for (let index = 0; index < FANS; index += 1) {
    addFan(leaves, index);
  }

  return leaves.build();
}

/** The palms that show, from far, where the ground is wet. */
export function createBuritis(): Group {
  const buritis = new Group();
  const places = BURITIS.map(placeMatrix);
  const trunk = new CylinderGeometry(0.15, 0.24, TRUNK_METERS, 9).translate(0, TRUNK_METERS / 2, 0);

  buritis.add(
    createOutlines(trunk, places),
    createInstances({ geometry: trunk, material: createToonPaint({ color: "#a08562" }) }, places),
    createInstances(
      {
        geometry: createLeaves(),
        material: createFlatPaint({
          colorNode: seasonLeaves(attribute<"vec3">("color", "vec3")),
          positionNode: positionLocal.add(windPush(positionLocal.y.mul(0.018), positionLocal)),
        }),
      },
      places,
    ),
  );

  return buritis;
}
