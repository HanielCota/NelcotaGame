import { createChance } from "@nelcota/game";
import { type InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { attribute } from "three/tsl";

import { createInstances } from "../drawing/instances";
import { createFlatPaint } from "../drawing/paint/toon";
import { createPetal } from "../drawing/shapes/petal";

const FLOWERS_EACH = 5;
const PETALS = 5;
const PETAL_SCALE = 0.62;
const PETAL_OUT_METERS = 0.1;
const REACH_METERS = 0.62;
const TONES = ["#ff9cc4", "#ffc3da", "#ff7fb0", "#fff0f6"] as const;
const UP = new Vector3(0, 1, 0);

/** Pink flowers over the bunches of leaves, which only a tree that was freed has. */
export function createBlossoms(bunches: readonly Matrix4[]): InstancedMesh {
  const chance = createChance(5);
  const petals: Matrix4[] = [];

  for (const bunch of bunches) {
    const middle = new Vector3().setFromMatrixPosition(bunch);

    for (let flower = 0; flower < FLOWERS_EACH; flower += 1) {
      const turn = chance() * Math.PI * 2;
      const lean = MathUtils.lerp(0.15, 1.15, chance());
      const outward = new Vector3(
        Math.sin(turn) * Math.sin(lean),
        Math.cos(lean),
        Math.cos(turn) * Math.sin(lean),
      );
      const place = middle.clone().addScaledVector(outward, REACH_METERS);
      const facing = new Quaternion().setFromUnitVectors(UP, outward);

      for (let petal = 0; petal < PETALS; petal += 1) {
        const around = new Quaternion().setFromAxisAngle(UP, (petal / PETALS) * Math.PI * 2);
        const direction = facing.clone().multiply(around);
        const out = new Vector3(0, 0.02, PETAL_OUT_METERS).applyQuaternion(direction);

        petals.push(
          new Matrix4().compose(
            place.clone().add(out),
            direction,
            new Vector3(PETAL_SCALE * 1.5, PETAL_SCALE, PETAL_SCALE),
          ),
        );
      }
    }
  }

  return createInstances(
    {
      geometry: createPetal(),
      material: createFlatPaint({ colorNode: attribute<"vec3">("color", "vec3") }),
      castShadow: false,
      tones: TONES.flatMap((tone) => Array.from({ length: PETALS }, () => tone)),
    },
    petals,
  );
}
