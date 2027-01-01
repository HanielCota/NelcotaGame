import { floorHeightAt } from "@nelcota/game";
import { Group, MathUtils, Matrix4 } from "three";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { createNut, NUT_COLOR } from "../../trees/cashew-fruit";
import { sizeOf } from "../enemy-looks";
import type { Flying } from "./coming-blows";

const NUT_SCALE = 3.4;
const HAND_HEIGHT = 1.2;
const ARC_METERS = 1.7;
const TURNS_PER_SECOND = 13; // in radians

const HERE = [new Matrix4()];

export interface ThrownNut {
  object: Group;
  /** Follows a nut on its way to one place. */
  show: (flying: Flying) => void;
}

/** Puts something where it is in the air, on a curve from the hands or the mouth to the ground. */
export function placeInFlight(object: Group, { enemy, target, share }: Flying): void {
  const size = sizeOf(enemy.kind);
  const start = floorHeightAt(enemy) + HAND_HEIGHT * size;

  object.position.set(
    MathUtils.lerp(enemy.x, target.x, share),
    MathUtils.lerp(start, floorHeightAt(target), share) +
      Math.sin(share * Math.PI) * ARC_METERS * size,
    MathUtils.lerp(enemy.z, target.z, share),
  );
}

/** Prepares the shape and the paint once, for every nut that somebody throws. */
export function createNutMaker(): () => ThrownNut {
  const geometry = createNut().center().scale(NUT_SCALE, NUT_SCALE, NUT_SCALE);
  const material = createToonPaint({ color: NUT_COLOR });

  return () => {
    const object = new Group();

    object.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));

    return {
      object,
      show(flying) {
        const { enemy, seconds } = flying;

        placeInFlight(object, flying);
        object.scale.setScalar(Math.sqrt(sizeOf(enemy.kind))); // as big as the queen, it would hide the fight
        object.rotation.set(seconds * TURNS_PER_SECOND, 0, seconds * 5);
      },
    };
  };
}
