import { approach, lerp } from "../../geometry/blend";
import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";

export const WIND = {
  seconds: 2.8,
  /** Hurts who is this close to its eye. */
  reach: 2.3,
  /** How far it goes. It leaves fast and stops little by little. */
  meters: 4.2,
  damage: 7,
  secondsPerHit: 0.5,
  /** After its last hit it only comes apart. */
  lastHitAt: 2.5,
} as const;

/** It is born this far ahead of who called it. */
const BIRTH_METERS = 1.1;

const SLOWDOWN = 1.7;

/** It goes after who is too heavy to lift, instead of passing by. */
const CLING_PER_SECOND = 6;

export interface Whirlwind extends GroundPoint {
  readonly id: string;
  /** Who called it. */
  readonly owner: string;
  readonly heading: number;
  readonly steps: number;
}

export function callWhirlwind(id: string, owner: string, player: Player): Whirlwind {
  return {
    id,
    owner,
    ...windWay(player, player.heading).from,
    heading: player.heading,
    steps: 0,
  };
}

/** Where it is born and where it stops, when nobody holds it. */
export function windWay(
  caller: GroundPoint,
  heading: number,
): { from: GroundPoint; to: GroundPoint } {
  const meters = WIND.meters * (1 - Math.exp(-SLOWDOWN * WIND.seconds));

  return {
    from: pointAhead(caller, heading, BIRTH_METERS),
    to: pointAhead(caller, heading, BIRTH_METERS + meters),
  };
}

function isCaught(wind: Whirlwind, foe: Foe): boolean {
  return gapTo(wind, foe) <= WIND.reach;
}

/** The wind after its owner gives up on it: it comes apart at once, and hurts nobody else. */
export function calmWhirlwind(wind: Whirlwind): Whirlwind {
  return { ...wind, steps: Math.max(wind.steps, stepsIn(WIND.lastHitAt)) };
}

/** Moves the wind by one step. Null when it is over. */
export function stepWhirlwind(wind: Whirlwind, foes: readonly Foe[]): Whirlwind | null {
  const steps = wind.steps + 1;
  const heavy = foes.find((foe) => isCaught(wind, foe));

  if (steps >= stepsIn(WIND.seconds)) {
    return null;
  }

  if (heavy !== undefined) {
    const share = approach(CLING_PER_SECOND, STEP_SECONDS);

    return { ...wind, steps, x: lerp(wind.x, heavy.x, share), z: lerp(wind.z, heavy.z, share) };
  }

  const speed = WIND.meters * SLOWDOWN * Math.exp(-SLOWDOWN * wind.steps * STEP_SECONDS);

  return { ...wind, steps, ...pointAhead(wind, wind.heading, speed * STEP_SECONDS) };
}

/** It hurts who is inside again and again, always at the same pace. */
export function landWhirlwind(wind: Whirlwind, foes: readonly Foe[]): Strike | null {
  if (wind.steps === 0 || wind.steps % stepsIn(WIND.secondsPerHit) !== 0) {
    return null;
  }

  const here = { x: wind.x, z: wind.z };

  return {
    kind: "whirlwind",
    from: here,
    to: here,
    hits: foes.filter((foe) => isCaught(wind, foe)).map((foe) => ({ foe, damage: WIND.damage })),
  };
}
