import { isEnemy } from "../../../enemies/enemy";
import { feetOf } from "../../../enemies/mind/walk";
import { type GroundPoint, headingTo, pointAhead } from "../../../geometry/shapes";
import { isInsideSolid } from "../../../movement/solids";
import type { Player } from "../../../players/player";
import { stepsIn } from "../../../time";
import { isNow } from "../../action";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { REPULSION } from "../gravity-skills";

/** For this long a wall still hurts who was thrown. */
const FLIES_FOR = 0.7;

/** Slower than this a wall is only a wall, in meters per second. */
const LEAST_PUSH = 9;

/** How far ahead of the skin a wall already stops somebody. */
const TOUCH_METERS = 0.25;

/** Somebody that the wave threw. */
export interface Flung {
  readonly foe: string;
  readonly owner: string;
  readonly steps: number;
}

function isRepelling({ action }: Player): boolean {
  return action.kind === "repulsion" && isNow(action, REPULSION.landsAt);
}

function repelledBy(player: Player, foes: readonly Foe[]): Foe[] {
  return foes.filter((foe) => gapTo(player, foe) <= REPULSION.reach);
}

/** The wave that leaves the wand in this step, or null. */
export function landRepulsion(player: Player, foes: readonly Foe[]): Strike | null {
  const here = { x: player.x, z: player.z };

  return isRepelling(player)
    ? {
        kind: "repulsion",
        from: here,
        to: here,
        hits: repelledBy(player, foes).map((foe) => ({ foe, damage: REPULSION.damage })),
      }
    : null;
}

/** Who flies because of the wave of this step. */
export function flungBy(owner: string, player: Player, foes: readonly Foe[]): Flung[] {
  return isRepelling(player)
    ? repelledBy(player, foes).map(({ id }) => ({ foe: id, owner, steps: 0 }))
    : [];
}

/** Null when they stopped, or were never light enough to fly. */
export function stepFlung(flung: Flung, foe: Foe | undefined): Flung | null {
  const isFlying =
    foe !== undefined && isEnemy(foe) && Math.hypot(foe.push.x, foe.push.z) >= LEAST_PUSH;

  return isFlying && flung.steps < stepsIn(FLIES_FOR) ? { ...flung, steps: flung.steps + 1 } : null;
}

/** The wall in front of who was thrown, or null when the way is free. */
export function crashOf(foe: Foe): Strike | null {
  if (!isEnemy(foe)) {
    return null;
  }

  const still: GroundPoint = { x: 0, z: 0 };
  const wall = pointAhead(foe, headingTo(still, foe.push), TOUCH_METERS);

  return isInsideSolid(wall, feetOf(foe))
    ? {
        kind: "wallCrash",
        from: wall,
        to: { x: foe.x, z: foe.z },
        hits: [{ foe, damage: REPULSION.wallDamage }],
      }
    : null;
}
