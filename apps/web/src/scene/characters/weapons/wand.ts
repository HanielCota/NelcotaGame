import { Group, Matrix4, Object3D } from "three";

import wandUrl from "../../../../assets/models/characters/weapons/wand.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import type { Weapons } from "../character";

const HERE = [new Matrix4()];

/** From the hand to the end of the light of the wand, in meters of the model. */
const TIP_METERS = 0.5;

function markOf(body: Object3D, name: string): Object3D {
  const mark = body.getObjectByName(name);

  if (mark === undefined) {
    throw new Error(`The model of the gravity mage has no "${name}" mark.`);
  }

  return mark;
}

/** Makes wands with the hand at the origin and the tip up. */
export async function loadWand(): Promise<() => Group> {
  const { geometry, map } = await loadModel(wandUrl);
  const drawn = new Group().add(
    createOutlines(geometry, HERE, THIN_OUTLINE),
    createInstances({ geometry, material: createToonPaint({ map }) }, HERE),
  );

  return () => drawn.clone();
}

/** The wand goes in the right hand, and every spell leaves its tip. */
export function holdWand(body: Object3D, wand: Group): Weapons {
  const tip = new Object3D();

  tip.position.y = TIP_METERS;
  wand.add(tip);
  markOf(body, "wandGrip").add(wand);

  return { blades: [], palm: markOf(body, "leftPalm"), orb: tip };
}
