import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import { BAT_CALL } from "./axe-skills";

/** Two bats that fly around who called them, and bite who comes close. */
export const BAT_FLOCK = {
  seconds: 6,
  bats: 2,
  /** Farther than the axe, so they also bite who does not come close. */
  reach: 5,
  damage: 3,
  /** Each bat bites once per second, one after the other: 12 bites, and 36 of damage without the night. */
  secondsPerBite: 0.5,
} as const;

/** It is always where its owner is. */
export interface BatFlock extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly steps: number;
}

export function isCallingBats({ action }: Pick<Player, "action">): boolean {
  return action.kind === "batCall" && isNow(action, BAT_CALL.callsAt);
}

/** Moves the flock by one step. Null when it is over, or when nobody is there to follow. */
export function stepBatFlock(flock: BatFlock, owner: GroundPoint | null): BatFlock | null {
  const steps = flock.steps + 1;

  if (owner === null || steps > stepsIn(BAT_FLOCK.seconds)) {
    return null;
  }

  return { ...flock, steps, x: owner.x, z: owner.z };
}

/** One bat bites the closest foe, and the other one bites somebody else when there are two. */
export function landBatBite(flock: BatFlock, foes: readonly Foe[]): Strike | null {
  const every = stepsIn(BAT_FLOCK.secondsPerBite);

  if (flock.steps === 0 || flock.steps % every !== 0) {
    return null;
  }

  const near = foes
    .filter((foe) => gapTo(flock, foe) <= BAT_FLOCK.reach)
    .toSorted((one, other) => gapTo(flock, one) - gapTo(flock, other));
  const bat = (flock.steps / every) % BAT_FLOCK.bats;
  const foe = near[bat] ?? near[0];

  return foe === undefined
    ? null
    : {
        kind: "batBite",
        from: { x: flock.x, z: flock.z },
        to: { x: foe.x, z: foe.z },
        hits: [{ foe, damage: BAT_FLOCK.damage }],
      };
}
