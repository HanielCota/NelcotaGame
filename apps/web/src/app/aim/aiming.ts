import { type Command, floorHeightAt, type Foe } from "@nelcota/game";

import type { Controls } from "../../input/controls";
import type { GameCamera } from "../../scene/view/camera";
import type { ShownPlayer } from "../match/shown-match";
import { findTarget } from "./find-target";
import { createTargetLock, findLockable } from "./target-lock";

/** From the feet of who floats to the middle of their body, which is what follows the mouse. */
const HELD_MIDDLE_METERS = 0.6;

/** Where the person of this page aims, from what they saw in the last picture. */
export interface Aiming {
  /** Somebody has just entered a match. */
  start: () => void;
  /** A window that covers the game takes the presses of the lock away. */
  read: (isCovered: boolean) => Pick<Command, "target" | "lockedOn">;
  /** What the person sees now. Gives who the aim is locked on, or null. */
  follow: (player: ShownPlayer, foes: readonly Foe[]) => Foe | null;
}

export function createAiming(
  box: HTMLElement,
  camera: GameCamera,
  controls: Pick<Controls, "readAim" | "takeLock">,
): Aiming {
  const lock = createTargetLock();
  let seen: { player: ShownPlayer; foes: readonly Foe[] } | null = null;

  return {
    start() {
      controls.takeLock(); // what was pressed before the match is not for it
      lock.start();
      seen = null;
    },
    read(isCovered) {
      const isAsked = controls.takeLock() && !isCovered;

      if (seen === null) {
        return { target: null, lockedOn: null };
      }

      const { player, foes } = seen;
      const spot = controls.readAim();
      const picture = box.getBoundingClientRect();
      const feet = floorHeightAt(player);

      if (isAsked) {
        const isLocked = lock.follow(player, foes) !== null;

        lock.toggle(findLockable({ spot, picture, camera, feet, isLocked }, player, foes));
      }

      const locked = lock.follow(player, foes);
      const { carried } = player;

      // Who floats goes to the mouse, also when the aim is locked on them, and not to their own feet.
      if (carried !== null && (locked === null || locked.id === carried.foe)) {
        const middle = feet + carried.height + HELD_MIDDLE_METERS;

        return {
          target: findTarget(spot, picture, camera, { feet: middle, bodies: [] }),
          lockedOn: locked?.id ?? null,
        };
      }

      return locked === null
        ? { target: findTarget(spot, picture, camera, { feet, bodies: foes }), lockedOn: null }
        : { target: { x: locked.x, z: locked.z }, lockedOn: locked.id };
    },
    follow(player, foes) {
      seen = { player, foes };

      return lock.follow(player, foes);
    },
  };
}
