import { Group, Matrix4, Vector3 } from "three";

import swordUrl from "../../../../assets/models/characters/weapons/sword.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";

export type Hand = "left" | "right";

/** The light that a blade leaves behind when it cuts. */
export interface BladeTrail {
  /** Where the edge starts and ends, in the drawing of the weapon. */
  readonly start: Vector3;
  readonly end: Vector3;
  /** From the old side of the stroke to the new one. */
  readonly colors: readonly [string, string, string];
}

/** A weapon that cuts, with its blade up from the origin, and the hand that leads it. */
export interface HeldBlade {
  object: Group;
  hand: Hand;
  trail: BladeTrail;
}

const SWORD_TRAIL: BladeTrail = {
  start: new Vector3(0, 0.3, 0.03),
  end: new Vector3(0, 0.98, -0.07),
  colors: ["#2b69b3", "#6fc3f7", "#d8f2ff"],
};

const IN_THE_HAND = [new Matrix4()];

/** Makes curved swords, with the middle of the grip at the origin and the blade up. */
export async function loadSword(): Promise<(hand: Hand) => HeldBlade> {
  const { geometry, map } = await loadModel(swordUrl);
  const material = createToonPaint({ map });

  return (hand) => {
    const object = new Group();

    object.add(
      createOutlines(geometry, IN_THE_HAND, THIN_OUTLINE),
      createInstances({ geometry, material }, IN_THE_HAND),
    );

    return { object, hand, trail: SWORD_TRAIL };
  };
}
