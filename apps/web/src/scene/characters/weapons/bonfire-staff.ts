import { type Group, type Object3D, Vector3 } from "three";

import staffUrl from "../../../../assets/models/characters/weapons/bonfire-staff.glb";
import type { Weapons } from "../character";
import { loadHeld, markOf } from "./held-parts";
import { Pendulum } from "./pendulum";

/** How far the weight of the lava stone is from where it hangs, in meters of the model. */
const STONE_METERS = 0.1;

/** The flame never stands still: how much taller it gets, and how fast. */
const FLICKER = 0.09;
const FLICKERS_PER_SECOND = 11;

const STILL_AIR = new Vector3();

/** Makes staffs with the hand at the origin and the cage of the fire up. */
export function loadBonfireStaff(): Promise<() => Group> {
  return loadHeld(staffUrl);
}

/** The staff goes in the right hand, with a small bonfire inside, and a stone hangs from the belt. */
export function holdBonfireStaff(body: Object3D, staff: Group): Weapons {
  const campfire = markOf(staff, "campfire");
  const stone = new Pendulum(markOf(body, "lavaCharm"), STONE_METERS);
  let age = 0;

  markOf(body, "staffGrip").add(staff);

  return {
    blades: [],
    palm: markOf(body, "leftPalm"),
    orb: campfire,
    show(_, seconds) {
      age += seconds;
      campfire.scale.y = 1 + FLICKER * Math.sin(age * FLICKERS_PER_SECOND);
      stone.swing(STILL_AIR, seconds);
    },
  };
}
