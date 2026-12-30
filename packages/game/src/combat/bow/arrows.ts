import { isFrozen } from "../../enemies/enemy";
import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { stopsArrow } from "../../movement/solids";
import type { HeroKind } from "../../players/hero";
import type { Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { type Action, isNow } from "../action";
import { type Foe, gapTo, gapToWay } from "../foe";
import type { Strike } from "../strikes";
import {
  canShootWalking,
  LEAP_SHOT,
  SHOTS,
  shotTimingOf,
  STEADY_SHOT,
  SUN_SHOT,
  WALKING_SHOT,
} from "./bow-skills";
import { ICE_SHOTS, ICE_VOLLEY, SHATTER } from "./ice-skills";

export type ArrowKind =
  | "arrow"
  | "strongArrow"
  | "leapArrow"
  | "sunArrow"
  | "iceArrow"
  | "strongIceArrow"
  | "volleyArrow"
  | "winterArrow";

interface ArrowLook {
  readonly metersPerSecond: number;
  /** How far it goes when nothing stops it. */
  readonly meters: number;
  /** From its way to the skin of who it hits. */
  readonly halfWidth: number;
  readonly damage: number;
  /** It goes through everybody, and hurts each one once. */
  readonly isPiercing: boolean;
}

/** Less damage than the swords for each second, because it comes from where nobody hits back. */
export const ARROWS = {
  arrow: { metersPerSecond: 26, meters: 11, halfWidth: 0.35, damage: 8, isPiercing: false },
  strongArrow: { metersPerSecond: 30, meters: 13, halfWidth: 0.5, damage: 19, isPiercing: true },
  leapArrow: { metersPerSecond: 28, meters: 11, halfWidth: 0.7, damage: 24, isPiercing: true },
  sunArrow: { metersPerSecond: 24, meters: 18, halfWidth: 1.6, damage: 110, isPiercing: true },
  iceArrow: { metersPerSecond: 26, meters: 11, halfWidth: 0.35, damage: 7, isPiercing: false },
  strongIceArrow: {
    metersPerSecond: 30,
    meters: 13,
    halfWidth: 0.5,
    damage: 16,
    isPiercing: true,
  },
  volleyArrow: { metersPerSecond: 32, meters: 12, halfWidth: 0.35, damage: 4, isPiercing: false },
  winterArrow: { metersPerSecond: 24, meters: 18, halfWidth: 1.6, damage: 90, isPiercing: true },
} as const satisfies Record<ArrowKind, ArrowLook>;

/** It leaves the bow this far ahead of the body. */
const BIRTH_METERS = 0.5;

/** The force of an arrow comes from this far behind it. */
const FORCE_METERS = 1;

/** An arrow on its way. */
export interface Arrow extends GroundPoint {
  readonly id: string;
  /** Who shot it. */
  readonly owner: string;
  readonly kind: ArrowKind;
  readonly heading: number;
  readonly steps: number;
  /** A common shot of who stood still. It is stronger. */
  readonly isSteady: boolean;
}

/** What only the match has to know about it. */
export interface FlyingArrow extends Arrow {
  /** The names of who it already hit. */
  readonly struck: readonly string[];
  readonly damage: number;
}

/** What leaves the string, and to where. */
export type Shot = Pick<Arrow, "kind" | "heading">;

/** Each arrow of a volley goes a little to one side, always the same one for the same arrow. */
const VOLLEY_WAVE = 2.4;

/** To which side the arrow of a volley that leaves in this step goes, in radians, or null. */
function volleyTurn(steps: number): number | null {
  const { startsAt, secondsPerArrow, arrows, spread } = ICE_VOLLEY;
  const arrow = (steps - stepsIn(startsAt)) / stepsIn(secondsPerArrow);
  const isLeaving = Number.isInteger(arrow) && arrow >= 0 && arrow < arrows;

  return isLeaving ? Math.sin(arrow * VOLLEY_WAVE) * spread : null;
}

function releasedKind(action: Action, hero: HeroKind): ArrowKind | null {
  switch (action.kind) {
    case "shot": {
      const { releasesAt } = shotTimingOf(action.combo, action.isQuick);

      if (!isNow(action, releasesAt)) {
        return null;
      }

      return hero === "iceArcher" ? ICE_SHOTS[action.combo] : SHOTS[action.combo].arrow;
    }

    case "leapShot":
      return isNow(action, LEAP_SHOT.releasesAt) ? "leapArrow" : null;
    case "sunShot": {
      if (!isNow(action, SUN_SHOT.releasesAt)) {
        return null;
      }

      return hero === "iceArcher" ? "winterArrow" : "sunArrow";
    }

    default:
      return null;
  }
}

/** The arrow that leaves the string in this step, or null. */
export function releasedArrow({ action, hero, heading }: Player): Shot | null {
  if (action.kind === "iceVolley") {
    const turn = volleyTurn(action.steps);

    return turn === null ? null : { kind: "volleyArrow", heading: heading + turn };
  }

  const kind = releasedKind(action, hero);

  return kind === null ? null : { kind, heading };
}

export function shootArrow(
  id: string,
  owner: string,
  { kind, heading }: Shot,
  shooter: GroundPoint,
): FlyingArrow {
  return {
    id,
    owner,
    kind,
    ...pointAhead(shooter, heading, BIRTH_METERS),
    heading,
    steps: 0,
    isSteady: false,
    struck: [],
    damage: ARROWS[kind].damage,
  };
}

/** What the legs do to a common shot. The skills are always the same. Damage is a whole number. */
export function steadyArrow(
  arrow: FlyingArrow,
  { action, hero, speed }: Player,
  chance: () => number,
): FlyingArrow {
  if (action.kind !== "shot" || !canShootWalking(hero)) {
    return arrow;
  }

  if (speed === 0) {
    return {
      ...arrow,
      isSteady: true,
      damage: Math.round(arrow.damage * STEADY_SHOT.damageShare),
    };
  }

  return {
    ...arrow,
    heading: arrow.heading + (chance() * 2 - 1) * WALKING_SHOT.spread,
    damage: Math.round(arrow.damage * WALKING_SHOT.damageShare),
  };
}

/** Where an arrow goes when it hits nobody. A wall stops it. */
export function arrowWay(
  shooter: GroundPoint,
  heading: number,
  kind: ArrowKind,
): { from: GroundPoint; to: GroundPoint } {
  const { metersPerSecond, meters } = ARROWS[kind];
  const from = pointAhead(shooter, heading, BIRTH_METERS);
  let to = from;

  for (let flown = 0; flown < meters && !stopsArrow(to); flown += metersPerSecond * STEP_SECONDS) {
    to = pointAhead(to, heading, metersPerSecond * STEP_SECONDS);
  }

  return { from, to };
}

/** The ice around somebody breaks with the arrow of the winter, and hurts too. */
function damageTo(foe: Foe, { kind, damage }: FlyingArrow): number {
  return kind === "winterArrow" && isFrozen(foe) ? Math.round(damage * SHATTER) : damage;
}

export interface ArrowStep {
  /** Null when it is over. */
  readonly arrow: FlyingArrow | null;
  /** Who it hit in this step, or the wall that stopped it. */
  readonly strike: Strike | null;
}

/** Moves an arrow by one step. */
export function stepArrow(arrow: FlyingArrow, foes: readonly Foe[]): ArrowStep {
  const { kind, heading, struck } = arrow;
  const { metersPerSecond, meters, halfWidth, isPiercing } = ARROWS[kind];
  const steps = arrow.steps + 1;
  const from = { x: arrow.x, z: arrow.z };
  const to = pointAhead(from, heading, metersPerSecond * STEP_SECONDS);
  const reached = foes
    .filter((foe) => !struck.includes(foe.id) && gapToWay(from, to, foe) <= halfWidth)
    .toSorted((one, other) => gapTo(from, one) - gapTo(from, other));
  const hit = isPiercing ? reached : reached.slice(0, 1);
  const isStopped = stopsArrow(to) || (hit.length > 0 && !isPiercing);
  const isSpent = steps * metersPerSecond * STEP_SECONDS >= meters;
  const next = { ...arrow, ...to, steps, struck: [...struck, ...hit.map(({ id }) => id)] };

  return {
    arrow: isStopped || isSpent ? null : next,
    strike:
      hit.length > 0 || isStopped
        ? {
            kind,
            from: pointAhead(from, heading, -FORCE_METERS),
            to,
            hits: hit.map((foe) => ({ foe, damage: damageTo(foe, arrow) })),
          }
        : null,
  };
}
