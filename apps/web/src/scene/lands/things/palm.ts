import {
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  SphereGeometry,
  Vector3,
} from "three";
import { positionLocal } from "three/tsl";

import { windPush } from "../../drawing/motion/wind";
import { createFlatPaint, createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { PaintedShape } from "../../drawing/shapes/painted-shape";
import type { ThingPart } from "./thing";

const TRUNK_METERS = 5.4;
const RINGS_PER_METER = 3;

/** The wind of the sea bent it when it was young. */
const LEAN_METERS = 1.1;

const FRONDS = 10;
const FROND_METERS = 2.7;
const LEAFLETS = 13;
const LEAFLET_METERS = 0.72;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const CROWN = new Vector3(LEAN_METERS, TRUNK_METERS, 0);

function createTrunk(): BufferGeometry {
  const trunk = new CylinderGeometry(0.13, 0.25, TRUNK_METERS, 9, 14).translate(
    0,
    TRUNK_METERS / 2,
    0,
  );
  const corners = trunk.getAttribute("position");

  for (let index = 0; index < corners.count; index += 1) {
    const share = Math.max(corners.getY(index) / TRUNK_METERS, 0);

    corners.setX(index, corners.getX(index) + share ** 1.7 * LEAN_METERS);
  }

  trunk.computeVertexNormals();

  return dye(trunk, ({ y }) => (Math.floor(y * RINGS_PER_METER) % 2 === 0 ? "#a5825a" : "#8c6a45"));
}

function createCoconuts(): BufferGeometry[] {
  return [0.4, 2.3, 4.4].map((turn) =>
    dye(new SphereGeometry(0.17, 10, 8), "#6f4a28").translate(
      CROWN.x + Math.sin(turn) * 0.24,
      CROWN.y - 0.2,
      Math.cos(turn) * 0.24,
    ),
  );
}

/** How much a leaf hangs at this share of its length, in meters. */
function droopAt(along: number): number {
  return along * along * 1.25;
}

/** One long leaf, cut into narrow pieces on both sides of its stem. */
function addFrond(shape: PaintedShape, index: number): void {
  const age = index / FRONDS; // the young ones stand up and the old ones hang
  const turn = new Euler(age * 1.05 - 0.85, index * GOLDEN_ANGLE, 0, "YXZ");
  const light = 1 - age * 0.3;
  const at = (side: number, along: number, drop: number): Vector3 =>
    new Vector3(side, -droopAt(along) - drop, along * FROND_METERS).applyEuler(turn).add(CROWN);

  for (let piece = 0; piece < LEAFLETS; piece += 1) {
    const near = piece / LEAFLETS;
    const far = (piece + 1) / LEAFLETS;
    const reach = LEAFLET_METERS * Math.sin(Math.PI * (0.14 + near * 0.8));

    for (const side of [-1, 1]) {
      const tip = at(side * reach, Math.min(near + 0.17, 1.04), reach * 0.34);
      const color = new Color(side > 0 ? "#86b53f" : "#6d9c36").multiplyScalar(light);

      shape.addTriangle([at(0, near, 0), at(0, far, 0), tip], color);
    }
  }
}

function createFronds(): BufferGeometry {
  const fronds = new PaintedShape();

  for (let index = 0; index < FRONDS; index += 1) {
    addFrond(fronds, index);
  }

  return fronds.build();
}

/** A coconut palm, bent by the wind of the sea. */
export function createPalm(): ThingPart[] {
  return [
    {
      geometry: joinShapes([createTrunk(), ...createCoconuts()]),
      material: createToonPaint({ vertexColors: true }),
    },
    {
      geometry: createFronds(),
      material: createFlatPaint({
        vertexColors: true,
        positionNode: positionLocal.add(windPush(positionLocal.y.mul(0.02), positionLocal)),
      }),
      hasOutline: false,
    },
  ];
}
