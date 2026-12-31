import { COLLAPSE, CRUSH, HURL, smoothstep } from "@nelcota/game";
import { Group, type InstancedMesh, MathUtils, Object3D } from "three";

import type { Pose } from "../characters/pose";
import type { StrikeEffect } from "../strikes/strike-effect";
import { createBlackHole } from "./black-hole";
import { createRocks } from "./rocks";

/** From the middle to the end of the drawing, in meters. */
const REACH_METERS = 0.58;

/** Over the open palm. */
const ABOVE_METERS = 0.1;
const BOB_METERS = 0.025;

const CHANGE_PER_SECOND = 11;

/** The little stones that go around it. */
const STONES = 5;
const ORBIT_METERS = 0.52;
const STONE_SIZE = 0.055;

/** How much bigger or smaller than usual it is now. */
function sizeOf({ action, actionSeconds: now }: Pose): number {
  switch (action.kind) {
    case "fallen":
      return 0;
    // The hand goes around with him, and a big one would pass through the body.
    case "dodge":
      return 0.3;
    case "levitation":
      return 1.3;
    case "hurl":
      return smoothstep(now, HURL.releasesAt, HURL.seconds);
    // All of it goes to the one in the sky.
    case "collapse":
      return 1 - smoothstep(now, 0.1, COLLAPSE.liftsAt);
    case "crush":
      return smoothstep(now, CRUSH.restsAt, CRUSH.seconds);
    default:
      return 1;
  }
}

function placeStones(stones: InstancedMesh, each: Object3D, age: number, size: number): void {
  for (let index = 0; index < STONES; index += 1) {
    const angle = age * 1.3 + (index / STONES) * Math.PI * 2;
    const away = ORBIT_METERS * (0.85 + 0.3 * ((index * 0.618) % 1)) * size;

    each.position.set(
      Math.sin(angle) * away,
      Math.cos(angle) * away * 0.3 + Math.sin(angle + index) * 0.06,
      Math.cos(angle) * away,
    );
    each.rotation.set(age * 1.4 + index, age + index * 2, index);
    each.scale.setScalar(STONE_SIZE * (0.7 + ((index * 0.381) % 1)) * size + 0.0001);
    each.updateMatrix();
    stones.setMatrixAt(index, each.matrix);
  }

  stones.instanceMatrix.needsUpdate = true;
}

/** The black hole over his open hand, which never leaves him. */
export function createHandHole(palm: Object3D): StrikeEffect {
  const hole = createBlackHole();
  const stones = createRocks(STONES);
  const object = new Group().add(hole.object, stones);
  const each = new Object3D();
  let size = 0;

  return {
    object,
    show(pose, seconds) {
      size = MathUtils.damp(size, sizeOf(pose), CHANGE_PER_SECOND, seconds);
      hole.age.value += seconds;
      palm.getWorldPosition(object.position);
      object.position.y += ABOVE_METERS + Math.sin(hole.age.value * 2.1) * BOB_METERS;
      hole.resize(size * REACH_METERS);
      stones.visible = size > 0.02;
      placeStones(stones, each, hole.age.value, size);
    },
  };
}
