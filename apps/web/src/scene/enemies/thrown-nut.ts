import { ENEMIES, floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Group, MathUtils, Matrix4 } from "three";

import { createInstances } from "../drawing/instances";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { createNut, NUT_COLOR } from "../trees/cashew-fruit";
import { sizeOf } from "./enemy-looks";
import type { ShownEnemy } from "./stance";

const NUT_SCALE = 3.4;
const HAND_HEIGHT = 1.2;
const ARC_METERS = 1.7;
const TURNS_PER_SECOND = 13; // in radians

const HERE = [new Matrix4()];

export interface ThrownNut {
  object: Group;
  /** Follows a nut that this enemy threw, on its way to one place. */
  show: (enemy: ShownEnemy, target: GroundPoint) => void;
}

/** If a nut of this enemy is in the air now. */
export function isThrowing({ kind, action }: ShownEnemy): boolean {
  const { leapMeters, explodes } = ENEMIES[kind];

  return action.kind === "attack" && leapMeters === 0 && !explodes;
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
      show({ kind, action, actionSeconds }, target) {
        if (action.kind !== "attack") {
          return;
        }

        const { from } = action;
        const size = sizeOf(kind);
        const share = MathUtils.clamp(actionSeconds / ENEMIES[kind].flightSeconds, 0, 1);
        const start = floorHeightAt(from) + HAND_HEIGHT * size;

        object.position.set(
          MathUtils.lerp(from.x, target.x, share),
          MathUtils.lerp(start, floorHeightAt(target), share) +
            Math.sin(share * Math.PI) * ARC_METERS * size,
          MathUtils.lerp(from.z, target.z, share),
        );
        object.scale.setScalar(Math.sqrt(size)); // a nut as big as the queen would hide the fight
        object.rotation.set(actionSeconds * TURNS_PER_SECOND, 0, actionSeconds * 5);
      },
    };
  };
}
