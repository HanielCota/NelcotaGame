import { floorHeightAt, type GroundPoint, smoothstep } from "@nelcota/game";
import { CircleGeometry, Group, Matrix4 } from "three";

import { createInstances } from "../drawing/instances";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { dye } from "../drawing/shapes/dye";
import { joinShapes } from "../drawing/shapes/join";
import type { Point } from "../drawing/shapes/limb";
import { createRoot } from "../drawing/shapes/root";
import { PASSAGE } from "./passage-path";

const HERE = [new Matrix4()];

function barkAt({ x, y, z }: { x: number; y: number; z: number }): string {
  return Math.sin(x * 9 + Math.sin(y * 3) + z * 7) > 0.35 ? "#8a6143" : "#66432f";
}

function createWood() {
  const roots = [-1.9, -1.1, 1.15, 1.95, 2.9].map((turn): Point[] => [
    [Math.sin(turn) * 0.7, 1, Math.cos(turn) * 0.7],
    [Math.sin(turn) * 1.35, 0.35, Math.cos(turn) * 1.35],
    [Math.sin(turn) * 2.1, -0.2, Math.cos(turn) * 2.1],
  ]);

  return joinShapes([
    dye(
      createRoot({
        way: [
          [0, -0.4, 0],
          [0.05, 1.2, 0],
          [0, 2.6, -0.1],
          [0.35, 3.7, -0.15],
        ],
        near: 1.45,
        far: 0.95,
      }),
      barkAt,
    ),
    ...roots.map((way) => dye(createRoot({ way, near: 0.42, far: 0.12 }), barkAt)),
    // The hole: a dark door with a lip, which looks at the camera.
    dye(new CircleGeometry(0.98, 24).scale(1, 1.25, 1), "#b98a5e").translate(0, 1.35, 1.52),
    dye(new CircleGeometry(0.8, 24).scale(1, 1.25, 1), "#120a08").translate(0, 1.35, 1.54),
  ]);
}

export interface HollowTrunk {
  readonly object: Group;
  /** Null when no trunk is needed. */
  show: (place: GroundPoint | null, seconds: number) => void;
}

/** The door of the last map, which comes out of the ground after the Boitatá falls. */
export function createHollowTrunk(): HollowTrunk {
  const geometry = createWood();
  const object = new Group().add(
    createOutlines(geometry, HERE),
    createInstances({ geometry, material: createToonPaint({ vertexColors: true }) }, HERE),
  );

  return {
    object,
    show(place, seconds) {
      const risen = smoothstep(seconds, PASSAGE.trunkRises, PASSAGE.trunkIsUp);

      object.visible = place !== null && risen > 0;

      if (place === null) {
        return;
      }

      const shake = Math.sin(seconds * 60) * 0.05 * (1 - risen);

      object.position.set(place.x + shake, floorHeightAt(place) - (1 - risen) * 4, place.z);
    },
  };
}
