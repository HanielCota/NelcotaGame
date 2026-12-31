import { Group, Matrix4, type Object3D, Vector3 } from "three";

import batAxeUrl from "../../../../assets/models/characters/weapons/bat-axe.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import type { Weapons } from "../character";
import type { BladeTrail } from "./sword";

const HERE = [new Matrix4()];

/** The wings of the axe are wide, so its stroke goes from the pole to beyond them. */
const AXE_TRAIL: BladeTrail = {
  start: new Vector3(0, 0.45, 0),
  end: new Vector3(0, 1.24, 0),
  colors: ["#8f1030", "#ff3b62", "#ffc2c9"],
};

let loading: Promise<() => Group> | null = null;

async function loadShape(): Promise<() => Group> {
  const { geometry, map } = await loadModel(batAxeUrl);
  const material = createToonPaint({ map });

  return () =>
    new Group().add(
      createOutlines(geometry, HERE, THIN_OUTLINE),
      createInstances({ geometry, material }, HERE),
    );
}

/** Makes axes with the hand at the origin and the blades up. The one in the air has the same shape. */
export async function loadBatAxe(): Promise<() => Group> {
  loading ??= loadShape();

  return loading;
}

/** The animation of the body moves the mark in the palm, where the axe goes. */
export function holdBatAxe(body: Object3D, axe: Group): Weapons {
  const grip = body.getObjectByName("axeGrip");

  if (grip === undefined) {
    throw new Error('The model of the vampire maid has no "axeGrip" mark.');
  }

  grip.add(axe);

  return {
    blades: [{ object: axe, hand: "right", trail: AXE_TRAIL }],
    show({ away }) {
      axe.visible = away?.axe !== true;
    },
  };
}
