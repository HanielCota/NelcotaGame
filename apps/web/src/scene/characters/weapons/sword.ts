import { Group, Matrix4 } from "three";

import swordUrl from "../../../../assets/models/characters/sword.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";

export type Hand = "left" | "right";

/** A sword, with its blade up from the origin, and the hand that holds it. */
export interface HeldSword {
  object: Group;
  hand: Hand;
}

const IN_THE_HAND = [new Matrix4()];

/** Makes curved swords, with the middle of the grip at the origin and the blade up. */
export async function loadSword(): Promise<(hand: Hand) => HeldSword> {
  const { geometry, map } = await loadModel(swordUrl);
  const material = createToonPaint({ map });

  return (hand) => {
    const object = new Group();

    object.add(
      createOutlines(geometry, IN_THE_HAND, THIN_OUTLINE),
      createInstances({ geometry, material }, IN_THE_HAND),
    );

    return { object, hand };
  };
}
