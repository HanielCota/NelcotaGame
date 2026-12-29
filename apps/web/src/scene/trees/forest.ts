import { PINK_IPES, type Placement, WILD_TREES, YELLOW_IPES } from "@nelcota/game";
import { CylinderGeometry, Group, Vector3 } from "three";

import { byChunk, createInstances, placeMatrix } from "../drawing/instances";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { createLeafBall } from "../leaves/leaf-ball";
import { createLeafMasses } from "../leaves/leaf-masses";
import { createLeafPaint, GREEN_LEAVES, PINK_LEAVES, YELLOW_LEAVES } from "../leaves/leaf-paint";

const LEAVES_PER_BALL = 110;
const LEAVES_PER_FLOWERING_BALL = 170; // the ipes are bigger and stand alone
const TRUNK_METERS = 2.4;
const IPE_SCALE = 1.35;

const CROWN: Placement[] = [
  { x: 0, y: 3.5, z: 0, scale: 1.7 },
  { x: 1.25, y: 2.95, z: 0.35, scale: 1.2 },
  { x: -1.15, y: 3.05, z: 0.55, scale: 1.25 },
  { x: 0.15, y: 2.75, z: 1.25, scale: 1.15 },
  { x: -0.2, y: 3, z: -1.2, scale: 1.2 },
];

function createTrunk(): CylinderGeometry {
  const trunk = new CylinderGeometry(0.2, 0.36, TRUNK_METERS, 9, 3);
  const corners = trunk.getAttribute("position");
  const corner = new Vector3();

  // A light curve, so it does not look like a pole.
  for (let index = 0; index < corners.count; index += 1) {
    corner.fromBufferAttribute(corners, index);
    corners.setX(index, corner.x + Math.sin(corner.y * 1.7) * 0.12);
  }

  trunk.translate(0, TRUNK_METERS / 2 - 0.05, 0);

  return trunk;
}

const growIpe = (place: Placement): Placement => ({ ...place, scale: IPE_SCALE });

/** The trees around the map and the ones that grew alone inside it, with the ipes in flower. */
export function createForest(): Group {
  const forest = new Group();
  const leaves = createLeafPaint();
  const bark = createToonPaint({ color: "#8a5f3f" });
  const trunk = createTrunk();

  for (const [geometry, trees] of [
    [createLeafBall(GREEN_LEAVES, LEAVES_PER_BALL), WILD_TREES],
    [createLeafBall(YELLOW_LEAVES, LEAVES_PER_FLOWERING_BALL), YELLOW_IPES.map(growIpe)],
    [createLeafBall(PINK_LEAVES, LEAVES_PER_FLOWERING_BALL), PINK_IPES.map(growIpe)],
  ] as const) {
    for (const chunk of byChunk(trees)) {
      const trunks = chunk.map(placeMatrix);

      forest.add(
        createOutlines(trunk, trunks),
        createInstances({ geometry: trunk, material: bark }, trunks),
        ...createLeafMasses({ geometry, material: leaves }, chunk, CROWN),
      );
    }
  }

  return forest;
}
