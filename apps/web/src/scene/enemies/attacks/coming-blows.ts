import {
  ATTACKS,
  damageOf,
  type Enemy,
  fillOf,
  FULL_HEALTH,
  type GroundPoint,
  healthShareOf,
  isMarked,
  middleOf,
  MINE,
  type Mine,
  PARRY,
  type Run,
  type Shape,
  warningSeconds,
  type Zone,
} from "@nelcota/game";
import { MathUtils } from "three";

import { FLASH_SECONDS, type MarkMoment } from "../../training/danger-mark";
import type { ShownEnemy } from "../stance";
import type { ShownRock } from "./boss-rock";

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
  /** Where it comes from, only when a rock in its way stops it. */
  readonly stoppedFrom?: GroundPoint;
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

/** From this share of a full health on, the mark has a double border. A mage is almost gone. */
const DEADLY_SHARE = 0.6;

/** A rock is seen this long before it lands, and comes from this high. */
const FALL_SECONDS = 0.35;
const SKY_METERS = 11;

function flashAfter(seconds: number): number {
  return seconds < 0 ? 0 : MathUtils.clamp(1 - seconds / FLASH_SECONDS, 0, 1);
}

/** Seconds since the attack left: negative while the enemy only gathers strength. Null without one. */
export function attackSeconds(enemy: ShownEnemy): number | null {
  const { action, actionSeconds } = enemy;

  switch (action.kind) {
    case "windup":
      return actionSeconds - warningSeconds(action.attack, enemy);
    case "attack":
      return actionSeconds;
    default:
      return null;
  }
}

function zonesOf({ action }: Pick<Enemy, "action">): Zone[] {
  return action.kind === "windup" || action.kind === "attack"
    ? ATTACKS[action.attack].zones(action)
    : [];
}

/** An attack that is over. Its clock goes on until the light of its last blow is gone. */
export interface AttackEcho {
  readonly enemy: ShownEnemy;
  /** Null when it went to its end. */
  readonly stoppedAt: number | null;
}

/** When a picture of an attack is taken, and since when it was announced. */
interface Moment {
  readonly seconds: number;
  readonly warning: number;
  /** What a whole blow of the enemy takes. */
  readonly damage: number;
  readonly healthShare: number | undefined;
}

function isDeadly({ share }: Pick<Zone, "share">, { damage, healthShare }: Moment): boolean {
  if (healthShare !== undefined) {
    return healthShare >= DEADLY_SHARE;
  }

  return Math.round(damage * share) >= FULL_HEALTH * DEADLY_SHARE;
}

function blowOf(zone: Zone, now: Moment): ComingBlow[] {
  const { seconds, warning } = now;
  const fill = fillOf(zone, seconds, warning);
  const left = zone.landsAt - seconds;
  const flash = flashAfter(-left);

  return fill === null || (left <= 0 && flash === 0)
    ? []
    : [
        {
          shape: zone.shape,
          moment: {
            fill,
            isCalling: left < PARRY.windowSeconds,
            isDeadly: isDeadly(zone, now),
            flash,
          },
        },
      ];
}

/**
 * The whole way of a charge is one mark: it is full when the body leaves, and fades behind it. Many
 * small ones would blink one by one, like a ladder.
 */
function blowOfRun(run: Run, pieces: readonly Zone[], now: Moment): ComingBlow[] {
  const { seconds, warning } = now;
  const announcedAt = Math.min(...pieces.map(({ landsAt, warns }) => landsAt - warns));
  const warns = run.startsAt - announcedAt;
  const fill = fillOf({ landsAt: run.startsAt, warns }, seconds, warning);
  const passed = Math.max(seconds - run.startsAt, 0) / run.seconds;
  const tail = FLASH_SECONDS / run.seconds;
  const called = pieces.filter(({ landsAt }) => landsAt - seconds < PARRY.windowSeconds);

  if (fill === null || passed >= 1 + tail) {
    return [];
  }

  return [
    {
      shape: run.way,
      moment: {
        fill: Math.min(fill, 1),
        isCalling: called.length > 0,
        isDeadly: pieces.some((piece) => isDeadly(piece, now)),
        flash: 0,
        sweep: { passed, tail, called: called.length / pieces.length },
      },
    },
  ];
}

function isRun(run: Run | null): run is Run {
  return run !== null;
}

function blowsIn(enemy: ShownEnemy, zones: readonly Zone[]): ComingBlow[] {
  const { action } = enemy;
  const seconds = attackSeconds(enemy);

  if (seconds === null || !isMarked(action)) {
    return [];
  }

  const moment = {
    seconds,
    warning: warningSeconds(action.attack, enemy),
    damage: damageOf(enemy),
    healthShare: healthShareOf(action.attack, enemy.phase),
  };
  const runs = new Set(zones.map(({ run }) => run).filter(isRun));
  const blows = [
    ...zones.filter(({ run }) => run === null).flatMap((zone) => blowOf(zone, moment)),
    ...[...runs].flatMap((run) =>
      blowOfRun(
        run,
        zones.filter((zone) => zone.run === run),
        moment,
      ),
    ),
  ];

  return "stopsAtRocks" in ATTACKS[action.attack]
    ? blows.map((blow) => ({ ...blow, stoppedFrom: { x: enemy.x, z: enemy.z } }))
    : blows;
}

/** Every mark that the attack of an enemy has on the ground now. */
export function blowsOf(enemy: ShownEnemy): ComingBlow[] {
  return blowsIn(enemy, zonesOf(enemy));
}

/** What still shines on the ground after an attack. Who was stopped lands nothing more. */
export function blowsOfEcho({ enemy, stoppedAt }: AttackEcho): ComingBlow[] {
  const zones = zonesOf(enemy);

  return blowsIn(
    enemy,
    stoppedAt === null
      ? zones
      : zones.filter(({ run, landsAt }) => run === null && landsAt <= stoppedAt),
  );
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

/** The rocks that are about to land, on their way down. */
export function fallingRocksOf(enemy: ShownEnemy): ShownRock[] {
  const seconds = attackSeconds(enemy) ?? -Infinity;

  return zonesOf(enemy)
    .filter(({ leaves }) => leaves === "rock")
    .flatMap(({ landsAt, shape }) => {
      const left = landsAt - seconds;
      const height = (left / FALL_SECONDS) * SKY_METERS;

      return left <= 0 || left > FALL_SECONDS ? [] : [{ ...middleOf(shape), height }];
    });
}
