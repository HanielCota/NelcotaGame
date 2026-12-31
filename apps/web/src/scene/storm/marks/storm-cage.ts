import { floorHeightAt, type GroundPoint, STEP_SECONDS, type Triangle } from "@nelcota/game";
import { Group, Vector3 } from "three";

import { type Bolt, createBolt } from "../bolt";

/** Each side has a line near the ground and one over it. */
const HEIGHTS = [0.35, 1.25] as const;
const OPENS_PER_SECOND = 6;
const FADES_SECONDS = 0.4;

export interface ShownCage {
  readonly corners: Triangle;
  readonly steps: number;
}

function at({ x, z }: GroundPoint, height: number, place: Vector3): Vector3 {
  return place.set(x, floorHeightAt({ x, z }) + height, z);
}

/** Three walls of lightning between three daggers. */
export function createStormCage(): {
  object: Group;
  show: (cage: ShownCage, seconds: number) => void;
} {
  const sides = [0, 1, 2].flatMap((side) =>
    HEIGHTS.map((height): { side: number; height: number; bolt: Bolt } => ({
      side,
      height,
      bolt: createBolt({ width: 0.09, spread: 0.24 }),
    })),
  );
  const object = new Group().add(...sides.map(({ bolt }) => bolt.object));
  const from = new Vector3();
  const to = new Vector3();
  let known: Triangle | null = null;
  let opened = 0;

  return {
    object,
    show({ corners, steps }, seconds) {
      opened = corners[0].x === known?.[0].x && corners[0].z === known[0].z ? opened : 0;
      known = corners;
      opened = Math.min(opened + seconds * OPENS_PER_SECOND, 1);

      const share = Math.min(opened, (steps * STEP_SECONDS) / FADES_SECONDS, 1);

      for (const { side, height, bolt } of sides) {
        const [start, end] = [corners[side], corners[(side + 1) % corners.length]];

        if (start !== undefined && end !== undefined) {
          bolt.stretch(at(start, height, from), at(end, height, to));
        }

        bolt.show(share, seconds);
      }
    },
  };
}
