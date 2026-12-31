import { approach, turnTowards } from "../../geometry/blend";
import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import { BODY_RADIUS, moveBody } from "../../movement/body";
import { STEP_SECONDS } from "../../time";
import type { Enemy } from "../enemy";
import { ENEMIES } from "../traits";
import { headingAround } from "./way-around";

/** The belly may lean over a wall. The feet of a mini boss need more room than a person. */
const FEET_SHARE = 0.7;

export function feetOf({ radius }: Enemy): number {
  return Math.max(radius * FEET_SHARE, BODY_RADIUS);
}

function moveEnemy(enemy: Enemy, meters: GroundPoint): GroundPoint {
  return moveBody(enemy, meters, feetOf(enemy));
}

/** One step to a place, straight or around what stands in the way. */
export function walkTo(enemy: Enemy, target: GroundPoint, speed: number): Enemy {
  const heading = headingAround({ ...enemy, feet: feetOf(enemy) }, target);
  const meters = Math.min(speed * STEP_SECONDS, metersBetween(enemy, target));
  const ahead = moveEnemy(enemy, { x: Math.sin(heading) * meters, z: Math.cos(heading) * meters });

  return {
    ...enemy,
    ...ahead,
    heading: turnTowards(
      enemy.heading,
      heading,
      approach(ENEMIES[enemy.kind].turnPace, STEP_SECONDS),
    ),
  };
}
