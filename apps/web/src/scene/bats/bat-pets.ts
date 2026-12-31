import { approach, floorHeightAt, metersBetween } from "@nelcota/game";
import { Group } from "three";

import type { Pose } from "../characters/pose";
import type { StrikeEffect } from "../strikes/strike-effect";
import { type Bat, createBatMaker } from "./bat";

const SCALE = 0.62;

/** Where each one likes to be: aside, up and behind, in meters from the feet of who they follow. */
const PERCHES = [
  { aside: 1.3, up: 2.6, behind: 0.3, late: 0 },
  { aside: 1.05, up: 1.95, behind: 0.6, late: 2.1 },
] as const;

/** They arrive a little after the body, and never lose it. */
const FOLLOWS_PER_SECOND = 5;
const LOST_METERS = 6;

const BOB_METERS = 0.12;

/** The two small bats that always go with the vampire maid. While they bite, they are not here. */
export function createBatPets(): StrikeEffect {
  const create = createBatMaker();
  const object = new Group();
  const pets = PERCHES.map((perch) => ({ perch, bat: create() }));
  let time = 0;

  object.add(...pets.map(({ bat }) => bat.object));

  function follow(bat: Bat, perch: (typeof PERCHES)[number], pose: Pose, seconds: number): void {
    const { position, rotation } = bat.object;
    const [sin, cos] = [Math.sin(pose.heading), Math.cos(pose.heading)];
    const goal = {
      x: pose.x + cos * perch.aside - sin * perch.behind,
      z: pose.z - sin * perch.aside - cos * perch.behind,
    };
    const isLost = metersBetween(position, goal) > LOST_METERS;
    const share = isLost ? 1 : approach(FOLLOWS_PER_SECOND, seconds);
    const height = floorHeightAt(pose) + perch.up + Math.sin(time * 2.6 + perch.late) * BOB_METERS;

    position.x += (goal.x - position.x) * share;
    position.y += (height - position.y) * share;
    position.z += (goal.z - position.z) * share;
    rotation.y = pose.heading;
    bat.flap(time + perch.late);
  }

  for (const { bat } of pets) {
    bat.object.scale.setScalar(SCALE);
  }

  return {
    object,
    show(pose, seconds) {
      object.visible = pose.away?.bats !== true && pose.action.kind !== "fallen";
      time += seconds;

      for (const { bat, perch } of pets) {
        follow(bat, perch, pose, seconds);
      }
    },
  };
}
