import { Group, Matrix4 } from "three";

import swordUrl from "../../../assets/models/characters/sword.glb";
import { createInstances } from "../drawing/instances";
import { loadModel } from "../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

export type Hand = "left" | "right";

/** A sword, with its blade up from the origin, and the hand that holds it. */
export interface HeldSword {
  object: Group;
  hand: Hand;
}

const IN_THE_HAND = [new Matrix4()];

/** A curved sword, with the middle of its grip at the origin and the blade up. */
export async function createSword(hand: Hand): Promise<HeldSword> {
  const { geometry, map } = await loadModel(swordUrl);
  const sword = new Group();

  sword.add(
    createOutlines(geometry, IN_THE_HAND, THIN_OUTLINE),
    createInstances({ geometry, material: createToonPaint({ map }) }, IN_THE_HAND),
  );

  return { object: sword, hand };
}
