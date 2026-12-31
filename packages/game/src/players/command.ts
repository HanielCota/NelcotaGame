import type { GroundPoint } from "../geometry/shapes";
import { metersFromMiddle } from "../map/lands/lands";
import { MAP_RADIUS } from "../map/places";

export const WANTS = [
  "swing",
  "dodge",
  "whirlwind",
  "dash",
  "skySword",
  "parry",
  "drink",
  "rise",
] as const;

/** One thing that somebody can ask for with one key or one button. */
export type Want = (typeof WANTS)[number];

/** What somebody wants to do. It never says where they are, or who they hit. */
export interface Command {
  /** Where to walk: the length goes from 0, stopped, to 1, running. */
  readonly walk: GroundPoint;
  /** Whoever walks goes faster while this is held. Alone it moves nobody. */
  readonly isSprinting: boolean;
  /** The button of a move that lasts for as long as it is held is still down. */
  readonly isHolding: boolean;
  /** The point of the ground under the mouse. Null when nothing points. */
  readonly target: GroundPoint | null;
  /**
   * The only foe that every move goes to, by its name, or null when the aim is free. A name and not
   * a place, because the foe walks while the command is on its way to the server.
   */
  readonly lockedOn: string | null;
  readonly wants: readonly Want[];
}

export const STANDING: Command = {
  walk: { x: 0, z: 0 },
  isSprinting: false,
  isHolding: false,
  target: null,
  lockedOn: null,
  wants: [],
};

/** Nobody runs faster by asking for more, and what is not a number is the same as standing. */
function cleanWalk({ x, z }: GroundPoint): GroundPoint {
  const length = Math.hypot(x, z);

  if (!Number.isFinite(length)) {
    return STANDING.walk;
  }

  const allowed = 1 / Math.max(length, 1);

  return { x: x * allowed, z: z * allowed };
}

/** Nobody points outside the map. The camera may show a little more than it. */
function cleanTarget(target: GroundPoint | null): GroundPoint | null {
  const isInside = target !== null && metersFromMiddle(target) <= MAP_RADIUS * 2;

  return isInside ? target : null;
}

export function cleanCommand(command: Command): Command {
  const { walk, isSprinting, isHolding, target, lockedOn, wants } = command;

  return {
    walk: cleanWalk(walk),
    isSprinting,
    isHolding,
    target: cleanTarget(target),
    lockedOn,
    wants: WANTS.filter((want) => wants.includes(want)),
  };
}
