import { gapToWay, pushFromFoes } from "../../combat/foe";
import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import { BODY_RADIUS, moveBody } from "../../movement/body";
import type { EnemyAction } from "../enemy";

/** A stone that fell from the sky and stays on the ground, in the way of everybody. */
export const ROCK = {
  /** Two people fit behind it. */
  radius: 1.1,
  /** With one more, the oldest breaks. */
  most: 4,
} as const;

export interface Rock extends GroundPoint {
  readonly id: string;
  /** Who brought it down. */
  readonly foe: string;
  readonly radius: number;
  /** Since it touched the ground. */
  readonly steps: number;
}

/** A rock is hard: nobody runs through it, not even in the middle of a roll. */
const MOST_PUSH = 0.35;

/** A rolling body goes this far into a rock, compared with its radius, before it stops. */
const CRASH_SHARE = 0.8;

/** The rock that a rolling body has just hit. */
export function findCrash(
  body: GroundPoint & { readonly radius: number },
  rocks: readonly Rock[],
): Rock | undefined {
  return rocks.find((rock) => metersBetween(body, rock) <= rock.radius + body.radius * CRASH_SHARE);
}

/** The newest ones, as many as the ground holds. */
export function keepNewest(rocks: readonly Rock[]): readonly Rock[] {
  return rocks.slice(-ROCK.most);
}

/** What is on the ground goes away when its owner falls, or gives up and walks home. */
export function holdsGround(owner: { health: number; action: EnemyAction } | undefined): boolean {
  return owner !== undefined && owner.health > 0 && owner.action.kind !== "calm";
}

/** If there is a rock between somebody and where a blow comes from. */
export function isSheltered(from: GroundPoint, body: GroundPoint, rocks: readonly Rock[]): boolean {
  return rocks.some((rock) => gapToWay(from, body, rock) <= 0);
}

/** The body, out of the rocks. */
export function keepOffRocks<Body extends GroundPoint>(body: Body, rocks: readonly Rock[]): Body {
  if (rocks.length === 0) {
    return body;
  }

  const { x, z } = body;
  const way = pushFromFoes({ x, z }, BODY_RADIUS, rocks, MOST_PUSH);

  return way.x === 0 && way.z === 0 ? body : { ...body, ...moveBody(body, way) };
}
