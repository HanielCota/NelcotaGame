import {
  ATTACKS,
  type Enemy,
  fillOf,
  type GroundPoint,
  isMarked,
  middleOf,
  MINE,
  type Mine,
  PARRY,
  type Shape,
  warningSeconds,
} from "@nelcota/game";
import { MathUtils } from "three";

import { FLASH_SECONDS, type MarkMoment } from "../../training/danger-mark";
import type { ShownEnemy } from "../stance";

/** A mine of the match, at the moment of the picture. */
export type ShownMine = Mine & {
  seconds: number;
  /** Since somebody lit it, or null. */
  fuseSeconds: number | null;
};

/** One blow that is about to land, or has just landed. */
export interface ComingBlow {
  readonly shape: Shape;
  readonly moment: MarkMoment;
}

/** Something that an enemy threw, on its way to the ground. */
export interface Flying {
  readonly enemy: ShownEnemy;
  readonly target: GroundPoint;
  /** From 0, in the hands, to 1, on the ground. */
  readonly share: number;
  readonly seconds: number;
}

/** What is thrown is in the air for this long, unless it has to land before. */
const FLIGHT_SECONDS = 0.7;

function flashAfter(seconds: number): number {
  return seconds < 0 ? 0 : MathUtils.clamp(1 - seconds / FLASH_SECONDS, 0, 1);
}

/** Seconds since the attack left: negative while the enemy only gathers strength. Null without one. */
export function attackSeconds({ action, actionSeconds, isAngry }: ShownEnemy): number | null {
  switch (action.kind) {
    case "windup":
      return actionSeconds - warningSeconds(action.attack, isAngry);
    case "attack":
      return actionSeconds;
    default:
      return null;
  }
}

function zonesOf({ action }: Pick<Enemy, "action">) {
  return action.kind === "windup" || action.kind === "attack"
    ? ATTACKS[action.attack].zones(action)
    : [];
}

/** Every mark that the attack of an enemy has on the ground now. */
export function blowsOf(enemy: ShownEnemy): ComingBlow[] {
  const { action, isAngry } = enemy;
  const seconds = attackSeconds(enemy);

  if (seconds === null || !isMarked(action)) {
    return [];
  }

  const warning = warningSeconds(action.attack, isAngry);

  return zonesOf(enemy).flatMap((zone) => {
    const fill = fillOf(zone, seconds, warning);
    const left = zone.landsAt - seconds;
    const flash = flashAfter(-left);

    return fill === null || (left <= 0 && flash === 0)
      ? []
      : [{ shape: zone.shape, moment: { fill, isCalling: left < PARRY.windowSeconds, flash } }];
  });
}

/** Only a mine that somebody lit has a mark. */
export function blowsOfMine({ fuseSeconds, x, z }: ShownMine): ComingBlow[] {
  if (fuseSeconds === null) {
    return [];
  }

  const left = MINE.fuseSeconds - fuseSeconds;

  return [
    {
      shape: {
        kind: "arc",
        x,
        z,
        inner: 0,
        radius: MINE.radius,
        heading: 0,
        halfAngle: Math.PI,
      },
      moment: {
        fill: fuseSeconds / MINE.fuseSeconds,
        isCalling: left < PARRY.windowSeconds,
        flash: 0,
      },
    },
  ];
}

/** Everything that an enemy has in the air now. */
export function flyingFrom(enemy: ShownEnemy): Flying[] {
  const seconds = attackSeconds(enemy) ?? -1;

  return zonesOf(enemy)
    .filter(({ isThrown }) => isThrown)
    .flatMap(({ landsAt, shape }) => {
      const flight = Math.min(landsAt, FLIGHT_SECONDS);
      const share = 1 - (landsAt - seconds) / flight;

      return share < 0 || share > 1 ? [] : [{ enemy, target: middleOf(shape), share, seconds }];
    });
}
