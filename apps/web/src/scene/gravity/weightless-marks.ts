import { floorHeightAt } from "@nelcota/game";
import { Group, Quaternion, TorusGeometry, Vector3 } from "three";

import { ECLIPSE } from "../eclipse/eclipse-paint";
import { sizeOf } from "../enemies/enemy-looks";
import { Marks, MOST_MARKED } from "../enemies/marks";
import type { ShownEnemy } from "../enemies/stance";

/** How big the rings are for a fruit, and how high they stay. In meters. */
const RING_METERS = 0.78;
const MIDDLE_METERS = 0.62;

/** Two rings that lean to different sides, each one with its own pace. */
const RINGS = [
  { lean: 0.5, turns: 2.2 },
  { lean: -0.42, turns: -1.7 },
] as const;

const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(0, 0, 1);

interface WeightlessMarks {
  object: Group;
  show: (enemies: readonly ShownEnemy[], time: number) => void;
}

/** Two rings of light around who lost the weight, because everybody hurts them more. */
export function createWeightlessMarks(): WeightlessMarks {
  const shape = new TorusGeometry(1, 0.026, 5, 36).rotateX(Math.PI / 2);
  const light = new Marks(shape, ECLIPSE.pale, MOST_MARKED * RINGS.length);
  const lean = new Quaternion();
  const turn = new Quaternion();

  return {
    object: new Group().add(light.object),
    show(enemies, time) {
      light.start();

      for (const { kind, x, z, height, weakSteps, action } of enemies) {
        if (weakSteps === 0 || action.kind === "dying") {
          continue;
        }

        const size = sizeOf(kind);
        const y = floorHeightAt({ x, z }) + height + MIDDLE_METERS * size;

        for (const ring of RINGS) {
          lean.setFromAxisAngle(AHEAD, ring.lean);
          turn.setFromAxisAngle(UP, time * ring.turns).multiply(lean);
          light.put([x, y, z], RING_METERS * size * (1 + 0.05 * Math.sin(time * 7)), turn);
        }
      }

      light.end();
    },
  };
}
