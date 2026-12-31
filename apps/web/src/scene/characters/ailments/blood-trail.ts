import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import {
  CircleGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createFlatPaint } from "../../drawing/paint/toon";
import { createStains, type Stain, STAINS } from "./stains";

const OVER_GROUND_METERS = 0.1; // over the stones of the paving too
const ROUND = 14;

/** One big drop, and the small ones that jumped from it: x, z and radius, in meters. */
const SPLATS = [
  [0, 0, 0.2],
  [0.15, 0.08, 0.13],
  [-0.24, 0.17, 0.07],
  [0.1, -0.29, 0.055],
  [0.34, -0.06, 0.04],
] as const;

const UP = new Vector3(0, 1, 0);

export interface BloodTrail {
  /** In the world, and not around the body: the stains stay where they fell. */
  object: InstancedMesh;
  show: (walker: GroundPoint, isBleeding: boolean, seconds: number) => void;
}

function sizeOf({ id, age }: Stain): number {
  const uneven = 0.75 + MathUtils.seededRandom(id + 1) * 0.5;

  return uneven * MathUtils.smoothstep(age, 0, 0.04) * (1 - MathUtils.smoothstep(age, 0.65, 1));
}

/** Prepares the shape and the paint once, for everybody. */
export function createBloodTrailMaker(): () => BloodTrail {
  const geometry = mergeGeometries(
    SPLATS.map(([x, z, radius]) =>
      new CircleGeometry(radius, ROUND).rotateX(-Math.PI / 2).translate(x, 0, z),
    ),
  );
  const material = createFlatPaint({ color: "#b3152c" });

  return () => {
    const object = new InstancedMesh(geometry, material, STAINS);
    const track = createStains();
    const matrix = new Matrix4();
    const place = new Vector3();
    const turn = new Quaternion();
    const scale = new Vector3();

    object.instanceMatrix.setUsage(DynamicDrawUsage);
    object.frustumCulled = false; // it is where the body was, and not where it was made
    object.receiveShadow = true;

    return {
      object,
      show(walker, isBleeding, seconds) {
        const stains = track(walker, isBleeding, seconds);

        object.visible = stains.length > 0;
        object.count = stains.length;

        for (const [index, stain] of stains.entries()) {
          const { id, x, z } = stain;

          place.set(x, floorHeightAt({ x, z }) + OVER_GROUND_METERS, z);
          turn.setFromAxisAngle(UP, id * 2.4);
          scale.setScalar(Math.max(sizeOf(stain), 0.01));
          object.setMatrixAt(index, matrix.compose(place, turn, scale));
        }

        object.instanceMatrix.needsUpdate = stains.length > 0;
      },
    };
  };
}
