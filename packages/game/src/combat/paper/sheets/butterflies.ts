import { approach, turnTowards } from "../../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../../geometry/shapes";
import { STEP_SECONDS, stepsIn } from "../../../time";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { BUTTERFLY_CALL } from "../paper-skills";
import { nearestFoe } from "./burst";

/** A butterfly of paper, from the hand or from a wound of who folded it. */
export const BUTTERFLY = {
  metersPerSecond: 9,
  /** Of who finds nobody. */
  livesFor: 5,
  /** This close to the skin of somebody, it lands on them. */
  touches: 0.15,
  /** The ones of the skill stay on the body for this long. */
  fuse: 2,
  damage: 10,
  /** The ones of his own body blow up as soon as they touch somebody. */
  origamiDamage: 12,
} as const;

const TURN_PER_SECOND = 7;
const FULL_TURN = Math.PI * 2;

export interface Butterfly extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  /** The side of the body where it is, once it is on somebody. */
  readonly heading: number;
  readonly steps: number;
  /** It is a part of his own body. */
  readonly isOrigami: boolean;
  /** Who it goes after, or who it is on. */
  readonly foe: string | null;
  /** Steps until it blows up, or null while it still flies. */
  readonly fuse: number | null;
}

type Born = Pick<Butterfly, "owner" | "x" | "z" | "heading" | "foe" | "isOrigami">;

/** All around him, and each one after somebody else while there is somebody else. */
export function spreadButterflies(
  owner: string,
  { x, z }: GroundPoint,
  { amount, isOrigami, preys }: { amount: number; isOrigami: boolean; preys: readonly Foe[] },
): Born[] {
  return Array.from({ length: amount }, (_, index) => ({
    owner,
    x,
    z,
    heading: (index / amount) * FULL_TURN - Math.PI,
    foe: preys[index % Math.max(preys.length, 1)]?.id ?? null,
    isOrigami,
  }));
}

/** On the body, and with it wherever it goes. */
function ride(butterfly: Butterfly, foe: Foe, fuse: number): Butterfly {
  return { ...butterfly, ...pointAhead(foe, butterfly.heading, foe.radius), foe: foe.id, fuse };
}

function seek(butterfly: Butterfly, foes: readonly Foe[]): Butterfly | null {
  const prey =
    foes.find(({ id }) => id === butterfly.foe) ??
    nearestFoe(butterfly, foes, BUTTERFLY_CALL.sight);

  if (butterfly.steps > stepsIn(BUTTERFLY.livesFor)) {
    return null;
  }

  if (prey !== undefined && gapTo(butterfly, prey) <= BUTTERFLY.touches) {
    const landed = { ...butterfly, heading: headingTo(prey, butterfly) };

    return ride(landed, prey, butterfly.isOrigami ? 0 : stepsIn(BUTTERFLY.fuse));
  }

  const turn = approach(TURN_PER_SECOND, STEP_SECONDS);
  const heading =
    prey === undefined
      ? butterfly.heading
      : turnTowards(butterfly.heading, headingTo(butterfly, prey), turn);

  return {
    ...butterfly,
    ...pointAhead(butterfly, heading, BUTTERFLY.metersPerSecond * STEP_SECONDS),
    heading,
    foe: prey?.id ?? null,
  };
}

/** Null when it is over: nobody was there for too long, or it has just blown up. */
export function stepButterfly(before: Butterfly, foes: readonly Foe[]): Butterfly | null {
  const butterfly = { ...before, steps: before.steps + 1 };

  if (butterfly.fuse === null) {
    return seek(butterfly, foes);
  }

  if (butterfly.fuse <= 0) {
    return null;
  }

  const foe = foes.find(({ id }) => id === butterfly.foe);

  // Who it was on is gone, and it has time to look for somebody else.
  return foe === undefined
    ? { ...butterfly, foe: null, fuse: null, steps: 0 }
    : ride(butterfly, foe, butterfly.fuse - 1);
}

/** The blow of one whose time is over. Another one may have just defeated who it was on. */
export function landButterfly(
  { x, z, fuse, foe: name, isOrigami }: Butterfly,
  foes: readonly Foe[],
): Strike | null {
  const foe = foes.find(({ id }) => id === name);

  if (fuse !== 0) {
    return null;
  }

  const damage = isOrigami ? BUTTERFLY.origamiDamage : BUTTERFLY.damage;

  return {
    kind: isOrigami ? "origamiBurst" : "butterflyBurst",
    from: { x, z },
    to: { x: foe?.x ?? x, z: foe?.z ?? z },
    hits: foe === undefined ? [] : [{ foe, damage }],
  };
}
